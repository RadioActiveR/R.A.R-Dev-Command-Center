import lockup from "../assets/rdcc-lockup.svg";
import icon from "../assets/rdcc-icon.svg";

// Temporary: keep the chosen style and delete the rest.
export const HEADERS = [
  "1. Original",
  "2. Lockup",
  "3. Original with new logo",
  "4. New logo, lockup colors",
  "5. Lockup, version on the right",
  "6. New logo, version on the right",
  "7. New logo, lockup colors, version on the right",
  "8. Larger lockup",
  "9. Larger lockup, version on the right",
];

export default function Header({ style, version }: { style: number; version: string }) {
  const useLockup = style === 2 || style === 5;
  const large = style === 8 || style === 9;
  const right = [5, 6, 7, 9].includes(style);
  const colored = style === 4 || style === 7;
  const tag = <span className="tag">{version && `v${version} • `}Tauri</span>;
  return (
    <header className={`brand${colored ? " colored" : ""}${right ? " right" : ""}`}>
      {useLockup ? (
        <img className="lockup" src={lockup} alt="RDCC, Rad’s Dev Command Center" />
      ) : large ? (
        <>
          <img className="lockup" src={icon} alt="" />
          <div className="wordmark">
            <strong>RDCC</strong>
            <span>Rad’s Dev Command Center</span>
          </div>
        </>
      ) : (
        <>
          {style === 1
            ? <span className="logo" aria-hidden="true">☢&#xFE0E;</span>
            : <img className="lockup" src={icon} alt="" />}
          <div>
            <h1>Rad’s Dev Command Center <i>•</i> <span>RDCC</span></h1>
            {!right && tag}
          </div>
        </>
      )}
      {(useLockup || large || right) && tag}
    </header>
  );
}
