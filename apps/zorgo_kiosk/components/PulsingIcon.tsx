import { View, Text, StyleSheet, TouchableOpacity, FlatList } from "react-native"
import { Image } from "@zorgo/native/components/Image";
import { useEffect, useState } from "react";
import React from "react"


interface PulsingIconProps {
    src: any
    size:number
}

const PulsingIcon = (props: PulsingIconProps) => {
    
    const [rad, setRad] = useState(0);
    useEffect(() => {
        const interval = setInterval(() => {

            setRad(prev=> prev > Math.PI * 2 ? 0 : prev + 0.05);

        }, 10);
        return () => clearInterval(interval);
    }, []);
    const scale = 1 + .10 * Math.sin(rad);
    return <>
        <Image
            style={{
                width:Math.round(props.size * scale),
                height: Math.round(props.size * scale)
            }} 
            source={props.src} 
        />
    </>

}

export default PulsingIcon;