import React from "react";
import { View, Text, Pressable, StyleSheet, ScrollView} from "react-native";
import { Href, Link } from "expo-router";


const WHITE = "rgb(255,255,255)";
const BLACK = "rgb(75,75,100)";
const BLACK_75 = "rgba(75,75,100,.75)"
const BLACK_50 = "rgba(75,75,100,.5)";
const BLACK_15 = "rgba(75,75,100,.15)";
const SECONDARY_BG = "rgb(235,235,235)";



function Widget({title, text}:{title:string,text:string}){
	return (
		<View className="flex-1 p-8 rounded-2xl" style={{backgroundColor:SECONDARY_BG}}>
			<Text className="font-semibold text-xl" style={{color:BLACK_75}}>{title}</Text>
			<Text className="font-bold text-4xl text-fontColor">{text}</Text>
		</View>
	)
}

const RevenueReportPage = () => {

	const PRIMARY = "rgb(157,67,255)";
  	const ON_PRIMARY = "white";

	const cashInDrawer = 0;
	const cardRevenue = 0;
	const physicalRevenue = 0;
	const onlineRevenue = 0;
	
	return (
		<View className="gap-4">
			<Text className="text-4xl font-bold text-fontColor ">Daily Revenue Report</Text>
			<Text className="text-xl" style={{color:BLACK_75}}>Take a look at how this location has been performing today.</Text>

			<View className="flex-row overflow-visible gap-4 mt-8">
				<Widget title={"Cash in Drawer"} text={"$" + cashInDrawer.toFixed(2)}/>
				<Widget title={"Card Swipe/Tap Revenue"} text={"$" + cardRevenue.toFixed(2)}/>
			</View>

			<View className="flex-row overflow-visible gap-4">
				<Widget title={"Physical Cash Revenue"} text={"$" + physicalRevenue.toFixed(2)}/>
				<Widget title={"Online Order Revenue"} text={"$" + onlineRevenue.toFixed(2)}/>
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

export default RevenueReportPage;


