import { SafeAreaView, StyleSheet, Text, TouchableOpacity, FlatList, View, TextInput, Image } from "react-native";
import { Link, Href } from "expo-router";
import { useFonts, Poppins_400Regular, Poppins_600SemiBold, Poppins_800ExtraBold } from "@expo-google-fonts/poppins";
import { useState, useEffect } from "react";
import SidePanel from "./components/SidePanel";
import CategoryRow from "./components/CategoryRow";
import CheckoutSummary from "./components/CheckoutSummary";
import Navbar from "./components/Navbar";
import { useGetCategoryData, useGetMenu } from "@/app/store/slices/menu";

const ZORGO_PURPLE = "rgb(153,67,233)";

export default function Index() {


  const [search, setSearch] = useState("");
  const categories = useGetCategoryData();
  const allItems = useGetMenu();

  return (
    <SafeAreaView style={styles.body}>

      {/* Using a custom navbar instead of the navbar component because of the search bar */}
      <View style={styles.navbarContainer}>


        {/* Right side of nav bar*/}
        <View style={{ flexDirection: "row", alignItems: "center" }}>

          <Link href={"/" as Href} dismissTo>
            <View style={styles.navButton}>
              <Image style={styles.navImage} source={require("../assets/images/back-icon.png")} />
            </View>
          </Link>

        </View>

        {/* Search bar in navbar */}
        <TextInput style={styles.searchInput} placeholder="Search menu items..." placeholderTextColor={"rgba(0,0,0,0.4)"} value={search} onChangeText={setSearch}></TextInput>

        {/* Left side of nav bar*/}
        <View style={{ flexDirection: "row", alignItems: "center" }}>

          <Link href={"/settings"}>
            <View style={styles.navButton}>
              <Image style={styles.navImage} source={require("../assets/images/settings-icon.png")} />
            </View>
          </Link>

        </View>
      </View>


      <View style={styles.main}>
          
          <View style={{padding:30,paddingTop:0, paddingBottom:0, flex:1}}>


          <FlatList

            data={categories}
            renderItem={({ item: category, index }) => {
              const catId = (category as any).categoryId ?? (category as any).category_id;
              const categoryItems = allItems.filter((m: any) => (
                (m.category_id ?? m.base_items?.category_id) === catId
              ));
              return (
                <CategoryRow key={index} category={category as any} items={categoryItems as any} search={search} />
              )
            }}

            showsVerticalScrollIndicator={false}
          />
        </View>

        <CheckoutSummary count={3} taxRate={0.06} subTotal={24.5} />



      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    backgroundColor: "rgb(237,237,237)"
  },
  main: {
    flex: 1
  },

  navbarContainer: {
    backgroundColor: "rgb(237,237,237)",
    padding: 10,
    paddingLeft: 30,
    paddingRight: 30,
    borderBottomColor: "rgba(0,0,0,0.1)",
    borderBottomWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },

  navButton: {
    padding: 15,
    backgroundColor: "rgba(0,0,0,.05)",
    borderRadius: 22,
  },

  navImage: {
    width: 25,
    height: 25,
  },

  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 2,
    borderRadius: 12,
    padding: 5,
    paddingLeft: 10,
    borderColor: "rgba(0,0,0,0.1)",
    marginBottom: 20,
  },

  searchInput: {
    flex: 1,
    fontWeight: 600,
    padding: 13,
    paddingLeft: 20,
    paddingRight: 20,
    marginLeft: 10,
    marginRight: 10,
    backgroundColor: "rgba(0,0,0,.05)",
    color: "rgb(50,50,50)",
    fontSize: 20,
    borderRadius: 15,
  },
})
