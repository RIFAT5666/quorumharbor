use std::cell::RefCell;

#[cfg(feature = "organizer")]
use primus_bfv::BfvClient;
#[cfg(feature = "evaluator")]
use primus_bfv::evaluation::{BfvEvaluator, BfvMultiplication};
use primus_bfv::{BfvContext, BfvParameters, ErrorDistribution, SecretKeyDistr};
#[cfg(feature = "organizer")]
use primus_decompose::{DecompositionBaseLog, DecompositionConfig};
use primus_glwe_rns::persistence::PublicObjectLimits;
use primus_modulus::BarrettModulus;
use primus_shape::PolyLength;

#[cfg(not(any(feature = "organizer", feature = "guardian", feature = "evaluator")))]
compile_error!("Select one QuorumHarbor role");
#[cfg(any(
    all(feature = "organizer", feature = "guardian"),
    all(feature = "organizer", feature = "evaluator"),
    all(feature = "guardian", feature = "evaluator")
))]
compile_error!("Build QuorumHarbor roles separately");

const DEGREE: usize = 32;
const MAX_PACKET: usize = 128 * 1024;
const LIMITS: PublicObjectLimits = PublicObjectLimits {
    max_bytes: 64 * 1024,
    max_poly_length: DEGREE,
    max_moduli: 2,
    max_words: 32_768,
    max_gaussian_standard_deviation: 1.0,
};

thread_local! {
    static BUFFER: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
    #[cfg(feature = "organizer")]
    static ORGANIZER: RefCell<Option<BfvClient<'static>>> = const { RefCell::new(None) };
}

// Upstream ciphertext_multiplication example. Functional fixtures only.
fn fixture() -> BfvContext {
    let parameters = BfvParameters::try_coefficients(
        PolyLength::new(DEGREE),
        BarrettModulus::new(193),
        &[1_125_899_906_826_241, 1_125_899_906_629_633].map(BarrettModulus::new),
        SecretKeyDistr::SparseTernary,
        ErrorDistribution::Gaussian { standard_deviation: 0.849 },
    ).expect("valid upstream BFV fixture");
    BfvContext::try_new(parameters).expect("valid upstream BFV context")
}

#[cfg(any(feature = "guardian", feature = "evaluator"))]
fn load_context(bytes: &[u8]) -> Option<BfvContext> {
    if bytes != fixture().public_bytes() {
        return None;
    }
    BfvContext::from_public_bytes(bytes, LIMITS).ok()
}

#[link(wasm_import_module = "quorum_entropy")]
unsafe extern "C" {
    fn fill(pointer: *mut u8, length: usize);
}

#[unsafe(no_mangle)]
unsafe extern "Rust" fn __getrandom_v03_custom(
    pointer: *mut u8,
    length: usize,
) -> Result<(), getrandom::Error> {
    // The WASM host binds this range to browser Web Crypto.
    unsafe { fill(pointer, length) };
    Ok(())
}

#[unsafe(no_mangle)]
pub extern "C" fn reserve(length: u32) -> u32 {
    if length as usize > MAX_PACKET {
        return 0;
    }
    BUFFER.with_borrow_mut(|bytes| {
        bytes.resize(length as usize, 0);
        bytes.as_mut_ptr() as u32
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn output_pointer() -> u32 {
    BUFFER.with_borrow(|bytes| bytes.as_ptr() as u32)
}

#[unsafe(no_mangle)]
pub extern "C" fn output_size() -> u32 {
    BUFFER.with_borrow(|bytes| bytes.len() as u32)
}

fn run(operation: impl FnOnce(&[u8]) -> Option<Vec<u8>>) -> u32 {
    BUFFER.with_borrow_mut(|bytes| {
        let output = operation(bytes);
        // Clear short-lived inputs, including the guardian's two synthetic bits.
        bytes.fill(0);
        *bytes = output.unwrap_or_default();
        u32::from(!bytes.is_empty())
    })
}

fn pack(parts: &[Vec<u8>]) -> Vec<u8> {
    let mut bytes = Vec::new();
    for part in parts {
        bytes.extend_from_slice(&(part.len() as u32).to_le_bytes());
        bytes.extend_from_slice(part);
    }
    bytes
}

fn unpack<const N: usize>(mut bytes: &[u8]) -> Option<[&[u8]; N]> {
    let mut result = [&[][..]; N];
    for part in &mut result {
        let (length, rest) = bytes.split_at_checked(4)?;
        let length = u32::from_le_bytes(length.try_into().ok()?) as usize;
        if length == 0 || length > LIMITS.max_bytes {
            return None;
        }
        (*part, bytes) = rest.split_at_checked(length)?;
    }
    bytes.is_empty().then_some(result)
}

#[cfg(feature = "organizer")]
#[unsafe(no_mangle)]
pub extern "C" fn start_drill() -> u32 {
    run(|input| ORGANIZER.with_borrow_mut(|organizer| {
        if organizer.is_some() || !input.is_empty() {
            return None;
        }
        // One drill per WASM instance. Its context lives until the instance ends.
        let context = Box::leak(Box::new(fixture()));
        let mut rng = rand::make_rng::<rand::rngs::StdRng>();
        let client = BfvClient::generate(context, &mut rng);
        let public_key = client.public_key(&mut rng);
        let decomposition = DecompositionConfig {
            log_basis: DecompositionBaseLog::new(8),
            level_count: None,
        };
        let relin = client.relinearization_key(0, decomposition, &mut rng).ok()?;
        let public_setup = pack(&[
            context.public_bytes().to_vec(),
            context.export_public_key(&public_key).ok()?,
            context.export_relinearization_key(&relin).ok()?,
        ]);
        *organizer = Some(client);
        Some(public_setup)
    }))
}

#[cfg(feature = "guardian")]
#[unsafe(no_mangle)]
pub extern "C" fn encrypt_answers() -> u32 {
    run(|input| {
        let [context, public_key, answers] = unpack(input)?;
        if answers.len() != 2 || answers.iter().any(|&answer| answer > 1) {
            return None;
        }
        let context = load_context(context)?;
        let public_key = context.import_public_key(public_key, LIMITS).ok()?;
        let mut encryptor = context.public_key_encryptor(&public_key).ok()?;
        let mut rng = rand::make_rng::<rand::rngs::StdRng>();
        let mut encrypted = Vec::with_capacity(2);
        for &answer in answers {
            let mut plaintext = context.new_plaintext();
            plaintext.as_mut()[0] = u64::from(answer);
            let ciphertext = encryptor.encrypt_centered(&plaintext, &mut rng);
            plaintext.as_mut().fill(0);
            encrypted.push(context.export_ciphertext(&ciphertext, 0).ok()?);
        }
        Some(pack(&encrypted))
    })
}

#[cfg(feature = "evaluator")]
#[unsafe(no_mangle)]
pub extern "C" fn check_answers() -> u32 {
    run(|input| {
        let [context, first, second] = unpack(input)?;
        let context = load_context(context)?;
        context.import_ciphertext(first, LIMITS).ok()?;
        context.import_ciphertext(second, LIMITS).ok()?;
        Some(vec![1])
    })
}

#[cfg(feature = "evaluator")]
#[unsafe(no_mangle)]
pub extern "C" fn evaluate_quorums() -> u32 {
    run(|input| {
        let [context, relin, a0, a1, b0, b1, c0, c1] = unpack(input)?;
        let context = load_context(context)?;
        let relin = context.import_relinearization_key(relin, LIMITS).ok()?;
        let mut multiply = BfvMultiplication::try_new(&context, &relin).ok()?;
        let mut basic = BfvEvaluator::new(&context, 0);
        let mut two = context.new_plaintext();
        two.as_mut()[0] = 2;
        let mut verdicts = Vec::with_capacity(2);

        for [a, b, c] in [[a0, b0, c0], [a1, b1, c1]] {
            let a = context.import_ciphertext(a, LIMITS).ok()?;
            let b = context.import_ciphertext(b, LIMITS).ok()?;
            let c = context.import_ciphertext(c, LIMITS).ok()?;
            let mut both = context.new_ciphertext(0);
            let mut twice_both = context.new_ciphertext(0);
            let mut either_but_not_both = context.new_ciphertext(0);
            let mut verdict = context.new_ciphertext(0);

            // Majority = ab + c(a + b - 2ab), separately for each scenario.
            multiply.multiply_to(&a, &b, &mut both);
            basic.mul_plain_to(&both, &two, &mut twice_both, primus_bfv::PlaintextEmbedding::Centered);
            basic.add_to(&a, &b, &mut either_but_not_both);
            basic.sub_assign(&mut either_but_not_both, &twice_both);
            multiply.multiply_to(&c, &either_but_not_both, &mut verdict);
            basic.add_assign(&mut verdict, &both);
            verdicts.push(context.export_ciphertext(&verdict, 0).ok()?);
        }
        Some(pack(&verdicts))
    })
}

#[cfg(feature = "organizer")]
#[unsafe(no_mangle)]
pub extern "C" fn open_verdicts() -> u32 {
    run(|input| ORGANIZER.with_borrow_mut(|organizer| {
        let organizer = organizer.as_mut()?;
        let verdicts = unpack::<2>(input)?;
        let mut result = Vec::with_capacity(2);
        for verdict in verdicts {
            let ciphertext = organizer.context().import_ciphertext(verdict, LIMITS).ok()?;
            let plain = organizer.decrypt(&ciphertext);
            let [bit, rest @ ..] = plain.as_ref() else { return None };
            if *bit > 1 || rest.iter().any(|&coefficient| coefficient != 0) {
                return None;
            }
            result.push(*bit as u8);
        }
        Some(result)
    }))
}
