"use client";

import React, { useState } from 'react';
import Image from 'next/image';

interface FileUploadProps {
    setFile: (file: File | null) => void;
    fileType?: string;
    name?: string;
}

export default function FileUpload(props: FileUploadProps) {

    const [previewUrl, setPreviewUrl] = useState<string | null>(null);



    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0] ?? null;
        props.setFile(selectedFile);
        if (selectedFile && props.fileType === "image/*") {
            setPreviewUrl(URL.createObjectURL(selectedFile));
        } else {
            setPreviewUrl(null);
        }
    };
    
    return (
        <div className="w-full">

            {props.name && (
                <p className="mb-2 text-sm font-medium text-white/60">
                    {props.name}
                </p>
            )}

            {previewUrl && (
                <Image src={previewUrl} alt="Uploaded preview" width={200} height={200} unoptimized className="w-[200px] rounded-2xl mb-3 h-auto object-contain"/>
            )}

            {props.fileType ? (
                <input
                    className="w-full cursor-pointer rounded-xl bg-lighterBg border-2 border-transparent p-3 text-sm text-white outline-none transition-colors focus:border-faintWhite file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-white/15 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-white/25"
                    type="file"
                    accept={props.fileType}
                    onChange={handleFileChange}
                />
            ) : (
                <input
                    className="w-full cursor-pointer rounded-xl bg-lighterBg border-2 border-transparent p-3 text-sm text-white outline-none transition-colors focus:border-faintWhite file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-white/15 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-white/25"
                    type="file"
                    onChange={handleFileChange}
                />
            )}
            
        </div>
    );
}