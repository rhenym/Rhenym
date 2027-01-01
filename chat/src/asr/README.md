`tinyasr.wasm` and `tinyasr-relaxed.wasm` (for browsers with relaxed SIMD, faster) are the speech recognizer [dkaraush/tinyasr](https://github.com/dkaraush/tinyasr), Apache License 2.0 (see `LICENSE`),
built without changes from commit `caecfc07cc1ebc5cc13337642ae7641c56455a6d` with Rust 1.100.0. SHA-256 `685b7d0bdf66d1098f67b1f0644e5b372c5d4c92c13d2d73fc08b8c80c554ca2` and
`93e9d338fcaca798f46470191b5d8780395f21ebcac0153c4b75d025ae494449`.

    cd web/wasm
    R="--remap-path-prefix=/root/tinyasr=tinyasr --remap-path-prefix=/root/.cargo=cargo --remap-path-prefix=/root/.rustup=rustup"
    RUSTFLAGS="-C target-feature=+simd128 $R" cargo build --release --target wasm32-unknown-unknown
    RUSTFLAGS="-C target-feature=+simd128,+relaxed-simd $R" cargo build --release --target wasm32-unknown-unknown --target-dir target/relaxed

The models (Apache 2.0) are not in the repository. `tools/models.mjs` fetches the Russian, English and Ukrainian one for the APK. The page opened in a browser, and other languages, download a model when the person asks for it, from
`huggingface.co/TelegramMessenger/TinyASR` at a fixed revision, and checks their SHA-256. They were trained mainly on YODAS v3 (CC BY 3.0).
Voice activity detection is Silero VAD (MIT).

Known engine issue: the baseline WebAssembly compiler of Chromium 113 on x86 miscomputes `i16x8.extmul_high_i8x16_s` when the second operand comes from memory, so `tinyasr.wasm` loses words there until the code warms up. Node.js 24 computes it correctly. The Android app is built for ARM only.
