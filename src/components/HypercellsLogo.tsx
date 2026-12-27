import React from 'react';

interface LogoProps {
  variant?: 'dark' | 'light';
  size?: number;
}

export const HypercellsLogo: React.FC<LogoProps> = ({
  variant = 'dark',
  size = 24,
}) => {
  const strokeColor = variant === 'light' ? '#E4ECE8' : '#20332E';
  const fillAccent = variant === 'light' ? '#397654' : '#E6F0E3';

  return (
    <span className={`hc-logo hc-logo--${variant}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect
          x="2.2"
          y="2.2"
          width="8.2"
          height="8.2"
          rx="1.8"
          stroke={strokeColor}
          strokeWidth="1.6"
        />
        <rect
          x="13.6"
          y="2.2"
          width="8.2"
          height="8.2"
          rx="1.8"
          stroke={strokeColor}
          strokeWidth="1.6"
        />
        <rect
          x="2.2"
          y="13.6"
          width="8.2"
          height="8.2"
          rx="1.8"
          fill={fillAccent}
          stroke={strokeColor}
          strokeWidth="1.6"
        />
        <rect
          x="13.6"
          y="13.6"
          width="8.2"
          height="8.2"
          rx="1.8"
          stroke={strokeColor}
          strokeWidth="1.6"
        />
      </svg>
      <span className="hc-logo__wordmark">hypercells.</span>
    </span>
  );
};
