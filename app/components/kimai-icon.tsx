type KimaiIconProps = {
  className?: string;
};

export function KimaiIcon({ className }: KimaiIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="#2DD4BF" strokeWidth="2" />
      <path
        d="M12 7v5l3 2"
        stroke="#2DD4BF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
