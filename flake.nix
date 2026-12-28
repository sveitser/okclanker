{
  description = "Measure model speeds for slopindex";

  # Each has llama.cpp prebuilt for its systems; the Vulkan one in unstable does not build.
  inputs.linux.url = "https://channels.nixos.org/nixos-26.11/nixexprs.tar.xz";
  inputs.mac.url = "https://channels.nixos.org/nixos-unstable/nixexprs.tar.xz";

  outputs = { self, linux, mac }:
    let
      bench = pkgs: llama: {
        # An installed llama.cpp or gh comes first, these are the fallback.
        default = pkgs.writeShellScriptBin "slopindex-bench" ''
          export PATH="$PATH:${pkgs.lib.makeBinPath [ llama pkgs.gh ]}"
          exec ${pkgs.python3}/bin/python3 ${./bench/bench.py} "$@"
        '';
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
