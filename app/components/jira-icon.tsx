type JiraIconProps = {
  className?: string;
};

export function JiraIcon({ className }: JiraIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M11.571 11.513H0a5.218 5.218 0 0 0 5.232 5.215h2.13v2.057A5.215 5.215 0 0 0 12.575 24V12.518a1.005 1.005 0 0 0-1.004-1.005Z"
        fill="#2684FF"
      />
      <path
        d="M6.178 17.643a5.215 5.215 0 0 0 7.373 0l5.776-5.776a5.215 5.215 0 0 0-7.373-7.373L6.178 10.27a5.215 5.215 0 0 0 0 7.373Z"
        fill="url(#jira-gradient-a)"
      />
      <path
        d="M17.643 6.178a5.215 5.215 0 0 0-7.373 0L4.494 11.954a5.215 5.215 0 0 0 7.373 7.373l5.776-5.776a5.215 5.215 0 0 0 0-7.373Z"
        fill="url(#jira-gradient-b)"
      />
      <defs>
        <linearGradient
          id="jira-gradient-a"
          x1="12.864"
          y1="6.178"
          x2="12.864"
          y2="17.643"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#0052CC" />
          <stop offset="1" stopColor="#2684FF" />
        </linearGradient>
        <linearGradient
          id="jira-gradient-b"
          x1="12.864"
          y1="6.178"
          x2="12.864"
          y2="17.643"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#0052CC" />
          <stop offset="1" stopColor="#2684FF" />
        </linearGradient>
      </defs>
    </svg>
  );
}
