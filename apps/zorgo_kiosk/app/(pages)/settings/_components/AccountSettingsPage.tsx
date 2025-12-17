import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { useSignIn, useSignOut, useGetUser } from "@zorgo/native/store/SessionStore";
import UserBlock from "@zorgo/native/components/mobile/SettingsPageComponents/UserBlock";
import PageTwoColumn from "@zorgo/native/components/mobile/SettingsPageComponents/PageTwoCol";

const AccountSettingsPage = () => {
    const user = useGetUser();
    const signIn = useSignIn();
    const signOut = useSignOut();

    console.log("user", user);

    const left = (
        <>
            <Text style={styles.title}>Account Settings</Text>
            {user ? (
                <Pressable onPress={() => signOut()}>
                    <UserBlock name={user.email ?? "Sign In"} signedIn={true} onPress={() => { signOut() }} />
                </Pressable>
            ) :
                (
                    <Pressable onPress={() => signIn()}>
                        <UserBlock name={"Sign In"} signedIn={false} onPress={() => { signIn() }} />
                    </Pressable>
                )}
        </>

    );



    return (
        <PageTwoColumn left={left} right={<></>} />
    );
};

const styles = StyleSheet.create({
    title: {
        fontSize: 24,
        fontWeight: 700,
        color: "rgb(50,50,50)",
        marginBottom: 12,
    },
    subtitle: {
        fontSize: 16,
        color: "rgb(100,100,100)",
    },
});

export default AccountSettingsPage;



