export function ManitaLogo() {
  return (
    <span className="manita-logo">
      <img className="manita-logo-mark" src="/manita-mark.png" alt="" />
      <span className="manita-word">
        Manit
        <span className="manita-word-a">
          <span className="manita-sparkle-back" aria-hidden="true">
            <span className="manita-sparkle-glow" />
            <svg className="manita-sparkle" viewBox="0 0 24 24">
              <path d="M12 0 13.15 8.4 16.2 4.2 14.4 9.3 23.6 12 14.4 14.7 16.2 19.8 13.15 15.6 12 24 10.85 15.6 7.8 19.8 9.6 14.7 0.4 12 9.6 9.3 7.8 4.2 10.85 8.4Z" />
            </svg>
            <svg className="manita-sparkle manita-sparkle-small" viewBox="0 0 24 24">
              <path d="M12 1 13.5 9.2 22.5 12 13.5 14.8 12 23 10.5 14.8 1.5 12 10.5 9.2Z" />
            </svg>
          </span>
          <span className="manita-word-a-letter">a</span>
        </span>
      </span>
    </span>
  );
}
