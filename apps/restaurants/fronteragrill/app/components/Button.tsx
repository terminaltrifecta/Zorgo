import React from 'react';
import cn from 'classnames';

// Define types for button props
type ButtonVariant = 'default' | 'red' | 'black' | 'bigRed' | 'white';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  disabled?: boolean;
  variant?: ButtonVariant;
  uppercase?: boolean;
}

const Button: React.FC<ButtonProps> = ({
  children,
  disabled=false,
  variant = 'default',
  uppercase = true,
  className = '',
  ...props
}) => {
  // Base styles to match your custom CSS
  const baseStyles = "h-full uppercase min-w-20 flex items-center justify-center font-semibold rounded-2xl transition hover:shadow-md";
  
  // Styles that vary based on variant
  const variantStyles = {
    default: "bg-brandRed text-brandWhite hover:bg-brandBlack text-xl",
    red: "bg-brandRed text-brandWhite hover:bg-brandWhite hover:text-brandRed text-xl",
    black: "bg-brandBlack text-brandWhite hover:bg-brandWhite hover:text-brandBlack text-xl",
    bigRed: "bg-brandRed text-brandWhite w-full text-2xl hover:bg-brandWhite hover:text-brandRed disabled:bg-brandBlack disabled:hover:text-brandWhite disabled:hover:bg-brandBlack",
    white: "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
  };

  // Optional text transform
  const textStyles = uppercase ? "uppercase" : "";

  return (
    <button
      disabled={disabled}
      className={cn(
        baseStyles,
        variantStyles[variant],
        textStyles,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

export default Button;
