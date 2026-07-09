type GitLabIconProps = {
  className?: string;
};

export function GitLabIcon({ className }: GitLabIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M23.955 13.587l-1.342-4.135-2.659-8.17a.455.455 0 0 0-.43-.31h-3.71l2.283 7.003H8.902l2.283-7.003H7.475a.455.455 0 0 0-.43.31L4.386 9.452 3.044 13.587a.924.924 0 0 0 .334 1.033L12 23.054l8.622-8.434a.924.924 0 0 0 .333-1.033Z"
        fill="#FC6D26"
      />
      <path
        d="M12 23.054 7.476 9.452h9.048L12 23.054Z"
        fill="#E24329"
      />
      <path
        d="M12 23.054 16.524 9.452H7.476L12 23.054Z"
        fill="#FC6D26"
      />
      <path
        d="m3.044 13.587 4.432-4.135h5.02L7.476 9.452 3.044 13.587Z"
        fill="#FCA326"
      />
      <path
        d="M20.956 13.587 16.524 9.452h5.02l-4.432 4.135h3.844Z"
        fill="#FCA326"
      />
    </svg>
  );
}
