import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import PageTwoCol from "../components/settings/PageTwoCol";
import UserBlock from "../components/UserBlock";
import { useGetUser, useSignIn, useSignOut } from "@zorgo/shared";

const AccountSettingsPage = () => {
    const user = useGetUser();
    const signIn = useSignIn();
    const signOut = useSignOut();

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
                        <UserBlock name={"Sign In"} signedIn={true} onPress={() => { signIn() }} />
                    </Pressable>
                )}
        </>

    );



    return (
        <PageTwoCol left={left} right={<></>} />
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


