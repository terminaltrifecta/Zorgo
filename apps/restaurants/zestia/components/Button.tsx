// components/Button.jsx
import Link from 'next/link';

export default function Button({ text, url, size = 'default', variant = 'primary', target = '_self' }) {
    const base =
        'inline-block font-black uppercase tracking-wide rounded-full border-2 transition-colors duration-200 no-underline w-full text-center';

    const sizes = {
        sm: 'text-xs py-2.5 px-5 leading-[14px]',       // header nav button
        default: 'text-lg py-5 px-8 leading-[18px]',    // standard CTA
    };

    const variants = {
        primary: 'bg-[#D91418] text-white border-[#D91418] hover:bg-[#A30F12] hover:border-[#A30F12] drop-shadow-xl',
        outline: 'bg-transparent text-[#D91418] border-[#D91418] hover:bg-[#D91418] hover:text-white',
        // white outline — used in red-background sections
        ghost: 'bg-transparent text-white border-white hover:bg-white hover:text-[#D91418]',
    };

    const classes = `${base} ${sizes[size]} ${variants[variant]}`;

    const isExternal = url?.startsWith('http');

    if (isExternal) {
        return (
            <a href={url} target={target || '_blank'} rel="noopener noreferrer" className={classes}>
                {text}
            </a>
        );
    }

    return (
        <Link href={url} target={target} className={classes}>
            {text}
        </Link>
    );
}