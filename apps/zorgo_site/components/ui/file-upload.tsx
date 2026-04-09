"use client";

import React, { useState } from 'react';
import Image from 'next/image';

interface FileUploadProps{
    
    setFile: any,
    fileType?: string
    name?: string

}

export default function FileUpload(props:FileUploadProps){

    const [previewUrl, setPreviewUrl] = useState<string | null>(null);



    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        props.setFile(selectedFile);
        if (selectedFile && props.fileType == "image/*") {
            setPreviewUrl(URL.createObjectURL(selectedFile));
        }
    };
    
    return (
        <div>

            {(props.name && <p className="text-xl text-fontColor opacity-75 font-semibold mb-3">{props.name}</p>)}

            {previewUrl && (
                <Image src={previewUrl} alt="Uploaded preview" width={200} height={200} unoptimized className="w-[200px] rounded-2xl mb-3 h-auto object-contain"/>
            )}

            {props.fileType?
            <input type="file" accept={props.fileType} onChange={handleFileChange} />:
            <input type="file" onChange={handleFileChange} />
            }
            
        </div>
    );
}