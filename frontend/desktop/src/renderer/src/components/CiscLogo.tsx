import logo from "../assets/branding/cisc-logo.svg";

/** The system mark (logo-branding.md §2). `decorative` is for a repeat beside the name. */
export function CiscLogo({ size, decorative = false }: { size: number; decorative?: boolean }) {
  return (
    <img
      className="cisc-logo"
      src={logo}
      width={size}
      height={size}
      alt={decorative ? "" : "CISC House Hub logo"}
    />
  );
}
