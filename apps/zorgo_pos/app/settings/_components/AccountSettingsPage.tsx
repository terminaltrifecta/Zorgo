import React from "react";
import { View, Text, Pressable, StyleSheet, ScrollView} from "react-native";
import { Href, Link } from "expo-router";
import {
	useSignIn,
	useSignOut,
	useGetUser,
} from "@zorgo/native/store/SessionStore";

const WHITE = "rgb(255,255,255)";
const BLACK = "rgb(75,75,100)";
const BLACK_75 = "rgba(75,75,100,.75)"
const BLACK_50 = "rgba(75,75,100,.5)";
const BLACK_15 = "rgba(75,75,100,.15)";
const SECONDARY_BG = "rgb(235,235,235)";



const AccountSettingsPage = () => {

	const PRIMARY = "rgb(157,67,255)";
  	const ON_PRIMARY = "white";

	const user = useGetUser();
	const signIn = useSignIn();
	const signOut = useSignOut();

	return (
		<View className="gap-8">
			<Text className="text-4xl font-bold text-fontColor">Account Settings</Text>
			{user ? (

				<View>
					
					<Text className="text-xl mb-2" style={{color:BLACK_75}}>
						Email: {user.email ?? "Logged in"}
					</Text>
					<Pressable
						onPress={() => signOut()}
						className="p-2 rounded-2xl w-[120px]"
						style={[{backgroundColor:PRIMARY},styles.darkShadow]}
					>
						<Text className="text-white text-xl font-bold text-center">Sign Out</Text>
					</Pressable>
					
				</View>


			) : (
				<View>

					<Text className="text-xl mb-2" style={{color:BLACK_75}}>
						Sign in with Google to begin using the POS.
					</Text>
					<Pressable
						onPress={() => signIn()}
						className="p-2 rounded-2xl w-[120px]"
						style={[{backgroundColor:PRIMARY},styles.darkShadow]}
					>
						<Text className="text-white text-xl font-bold text-center">Sign In</Text>
					</Pressable>
					
				</View>
			)}

			<View style={{gap:4, marginTop:400}}>
				<Text>Debugging stuff, will delete later</Text>
				<Link href={"/menu"}>
					<View style={{padding:10, backgroundColor:SECONDARY_BG, borderRadius:10}}>
						<Text>Jump to menu</Text>
					</View>
				</Link>
				<Link href={"/payment" as Href}>
					<View style={{padding:10, backgroundColor:SECONDARY_BG, borderRadius:10}}>
						<Text>Jump to payment</Text>
					</View>
				</Link>
			</View>
		</View>
	);
};

const styles = StyleSheet.create({
  shadow: {
	shadowColor: BLACK_50,
	shadowOffset: { width: 0, height: 4 },
	shadowOpacity: 0,
	shadowRadius: 10,
	elevation: 10,
  },

  darkShadow: {
	shadowColor: "rgb(0,0,0)",
	shadowOffset: { width: 0, height: 4 },
	shadowOpacity: 0,
	shadowRadius: 10,
	elevation: 10,
  },
});

export default AccountSettingsPage;


