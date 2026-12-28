{
  description = "Measure model speeds for slopindex; built from the source in bench/";

  # Each has llama.cpp prebuilt for its systems; the Vulkan one in unstable does not build.
  inputs.linux.url = "https://channels.nixos.org/nixos-26.11/nixexprs.tar.xz";
  inputs.mac.url = "https://channels.nixos.org/nixos-unstable/nixexprs.tar.xz";

  outputs = { self, linux, mac }:
    let
      version = "0.0.25";
      archives = {
        x86_64-linux = { name = "linux-x86_64"; hash = "0c5e90877eda2a174500dbe02f37b35b0c5e771a7e60919b3eb42cb517fd7e84"; };
        aarch64-linux = { name = "linux-arm64"; hash = "68a0dd09f4386ee8a39c4120857e015fc94afa1830ca98341bb7a0fb294b2249"; };
        aarch64-darwin = { name = "macos-arm64"; hash = "d480f13c805a11a829297fd5dcc9cb0cef71fbcbbacae87725dd3edaabdbe566"; };
      };

      bench = pkgs: llama:
        let
          system = pkgs.stdenv.hostPlatform.system;
          onLinux = pkgs.stdenv.hostPlatform.isLinux;

          # The Blood compiler, as its makers release it.
          blood = pkgs.stdenv.mkDerivation {
            pname = "blood";
            inherit version;
            src = pkgs.fetchurl {
              url = "https://github.com/anomalyco/blood/releases/download/v${version}/blood-${version}-${archives.${system}.name}.tar.gz";
              sha256 = archives.${system}.hash;
            };
            sourceRoot = ".";
            nativeBuildInputs = pkgs.lib.optionals onLinux [ pkgs.autoPatchelfHook ];
            dontStrip = true;
            installPhase = "mkdir $out; cp -r $(dirname $(find . -name blood -type f)) $out/bin";
          };

          # The packages that bench/package.lock names. After a change there: put pkgs.lib.fakeHash here, and Nix says the new hash.
          packages = pkgs.runCommand "bench-packages"
            {
              nativeBuildInputs = [ blood pkgs.git ];
              outputHashMode = "recursive";
              outputHash = "sha256-5T78lwh3p10F5T5AyNjKdarqcOZYXwS0/s4oZ/+ONgE=";
              impureEnvVars = pkgs.lib.fetchers.proxyImpureEnvVars ++ [ "NIX_SSL_CERT_FILE" ];
            } ''
            mkdir home src; export HOME=$PWD/home
            [ -r "$NIX_SSL_CERT_FILE" ] || NIX_SSL_CERT_FILE=${pkgs.cacert}/etc/ssl/certs/ca-bundle.crt
            export GIT_SSL_CAINFO=$NIX_SSL_CERT_FILE
            cp -r ${./bench}/. src; cd src
            blood pkg fetch
            cd $HOME/.cache/blood/v1/pkgs
            mkdir $out; cp -r $(ls -A | grep -v '^git$') $out
          '';

          program = pkgs.stdenv.mkDerivation {
            name = "bench";
            src = ./bench;
            nativeBuildInputs = [ blood pkgs.clang pkgs.lld ];
            # Static on Linux, the same as the program to download.
            BLOOD_MUSL_SYSROOT = pkgs.lib.optionalString onLinux (pkgs.runCommand "musl" { } ''
              cp -rs --no-preserve=mode ${pkgs.musl} $out
              cp -rs --no-preserve=mode ${pkgs.musl.dev}/include $out/
              ln -s ${pkgs.stdenv.cc.cc}/lib/gcc/*/*/{crtbeginT.o,crtend.o,libgcc.a,libgcc_eh.a} $out/lib/
            '');
            buildPhase = ''
              export HOME=$TMPDIR
              mkdir -p $HOME/.cache/blood/v1; cp -r ${packages} $HOME/.cache/blood/v1/pkgs; chmod -R +w $HOME/.cache
              # Blood starts the C compiler without the variables that Nix's compiler needs.
              export -p > env.sh; printf '#!%s\n. %s/env.sh; exec clang "$@"\n' "$SHELL" "$PWD" > cc; chmod +x cc; export BLOOD_CC=$PWD/cc
              blood build --release ${pkgs.lib.optionalString onLinux "--target ${pkgs.stdenv.hostPlatform.parsed.cpu.name}-unknown-linux-musl"} -o bench
            '';
            installPhase = "install -D bench $out/bin/bench";
          };
        in
        {
          # An installed llama.cpp or gh comes first, these are the fallback.
          default = pkgs.writeShellScriptBin "slopindex-bench" ''
            export PATH="$PATH:${pkgs.lib.makeBinPath [ llama pkgs.gh pkgs.curl ]}"
            exec ${program}/bin/bench "$@"
          '';
          inherit program;
        };
      # Vulkan runs on NVIDIA, AMD and Intel cards.
      on = system: let pkgs = linux.legacyPackages.${system}; in bench pkgs pkgs.llama-cpp-vulkan;
    in
    {
      packages = {
        x86_64-linux = on "x86_64-linux";
        aarch64-linux = on "aarch64-linux";
        aarch64-darwin = let pkgs = mac.legacyPackages.aarch64-darwin; in bench pkgs pkgs.llama-cpp;
      };
    };
}
