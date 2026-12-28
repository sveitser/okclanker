{
  description = "Measure model speeds for slopindex";

  inputs.nixpkgs.url = "https://channels.nixos.org/nixos-unstable/nixexprs.tar.xz";

  outputs = { self, nixpkgs }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" "aarch64-darwin" ];
      each = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      packages = each (pkgs: rec {
        # Vulkan runs on NVIDIA, AMD and Intel cards; Macs get Metal.
        llama = if pkgs.stdenv.hostPlatform.isLinux then pkgs.llama-cpp-vulkan else pkgs.llama-cpp;
        # An installed llama.cpp or gh comes first, these are the fallback.
        default = pkgs.writeShellScriptBin "slopindex-bench" ''
          export PATH="$PATH:${pkgs.lib.makeBinPath [ llama pkgs.gh ]}"
          exec ${pkgs.python3}/bin/python3 ${./bench/bench.py} "$@"
        '';
      });
    };
}
