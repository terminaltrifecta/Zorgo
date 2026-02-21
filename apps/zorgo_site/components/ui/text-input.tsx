interface TextInputProps{
    
    onChange: any,
    value: string,
    name?: string,
    placeholder?: string,
    multi?: boolean

}

export default function TextInput(props:TextInputProps){
    const placeholder = props.placeholder ? props.placeholder : "";

    const handleInputChange = (event) => {
        props.onChange(event.target.value);
    };

    return ( 
        <div>
            {(props.name && <p className="text-xl text-fontColor opacity-75 font-semibold mb-3">{props.name}</p>)}
            {props.multi?
                <textarea
                    className="bg-secondaryBg outline-none p-2 px-4 text-fontColor text-xl rounded-xl resize-none w-full"
                    value={props.value}
                    onChange={handleInputChange}
                    placeholder={placeholder}
                    rows={3}
                    
                />
                :
                <input
                    className="bg-secondaryBg outline-none p-2 px-4 text-fontColor text-xl rounded-xl w-full"
                    type="text"
                    value={props.value}
                    onChange={handleInputChange}
                    placeholder={placeholder}
                    
                />
            }
        </div>
    )
}