import { Link, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@zorgo/shared/src/components/Image";
import {
  Text,
  View,
  TextInput,
  Pressable,
  TouchableOpacity,
  TouchableHighlight,
  StyleSheet,
  ScrollView,
  FlatList,
} from "react-native";
import { useEffect, useState } from "react";
import React from "react";
import useStripeStore from "@zorgo/shared/store/StripeStore";
import { useStripeTerminal } from "@stripe/stripe-terminal-react-native";
import { Reader } from "@stripe/stripe-terminal-react-native";
// dummy data

export default function Settings() {
  const readers = useStripeStore((state) => state.readers);
  const connectedReader = useStripeStore((state) => state.connectedReader);
  const connectToReader = useStripeStore((state) => state.connectToReader);
  const disconnectReader = useStripeStore((state) => state.disconnectReader);
  const rebootReader = useStripeStore((state) => state.rebootReader);
  const discoverReaders = useStripeStore((state) => state.discoverReaders);
  const router = useRouter();

  const terminal = useStripeTerminal();

  return (
    <SafeAreaView className="flex-1 bg-white">
      <TouchableOpacity
        onPress={() => {
          router.dismissTo("/");
        }}
      >
        <View
          className="w-[60px] h-[60px] bg-fontColor rounded-[20px] justify-center items-center m-[20px]"
          style={styles.shadow}
        >
          <Image
            className="w-[30px] h-[30px]"
            source={require("./assets/images/back.png")}
          />
        </View>
      </TouchableOpacity>

      <ScrollView className="flex-1 bg-white">
        <View className="flex-row gap-4 mx-40 mb-12">
          <TouchableOpacity
            onPress={() => {
              discoverReaders(terminal);
            }}
          >
            <View
              className="bg-[rgb(153,67,233)] rounded-[20px] justify-center items-center p-4"
              style={styles.shadow}
            >
              <Text className="text-[25px] text-white font-semibold">
                Discover Readers
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              console.log("log info ============");
              console.log("connectedReader", connectedReader);
              console.log("====================");
            }}
          >
            <View
              className="bg-[rgb(153,67,233)] rounded-[20px] justify-center items-center p-4"
              style={styles.shadow}
            >
              <Text className="text-[25px] text-white font-semibold">
                Log Info
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        <View className="flex-row items-center w-[500px] ml-auto mr-auto mb-[60px]">
          <View
            className={
              "w-[80px] h-[80px] rounded-[30px] justify-center items-center mr-[20px]" +
              (connectedReader !== null
                ? " bg-zorgoPurple"
                : " bg-[rgb(220,220,220)]")
            }
            style={connectedReader !== null ? styles.shadow : {}}
          >
            <Image
              className="w-[50px] h-[50px]"
              source={require("./assets/images/bluetooth.png")}
            />
          </View>

          <View className="flex-1">
            <Text className="text-[35px] text-fontColor font-semibold w-[100%]">
              Paired Reader
            </Text>
            <Text className="text-[20px] text-[rgba(75,75,100,0.75)] w-[100%]">
              View the currently paired reader or select a new one.
            </Text>
          </View>

          <View className="w-[0px]"></View>
        </View>
        <>
          <Text className="text-[20px] text-[rgba(75,75,100,0.75)] text-center mb-[20px]">
            Available Readers
          </Text>
          <View className="w-[500px] ml-auto mr-auto bg-[rgb(240,240,240)] pt-0 pb-0 rounded-[20px]">
            {readers.length > 0 ? (
              readers.map((item, index) =>
                connectedReader?.deviceType === item.deviceType ? (
                  <SelectedReader key={index} reader={item} />
                ) : (
                  <Reader key={index} reader={item} />
                )
              )
            ) : (
              <Text>No readers found</Text>
            )}
          </View>
        </>
      </ScrollView>
    </SafeAreaView>
  );

  function Reader({ reader }: { reader: Reader.Type }) {
    return (
      <TouchableOpacity
        className={"px-12 py-6 border-b-[rgba(0,0,0,0.1)] border-b"}
        onPress={() => {
          connectToReader(reader, terminal);
        }}
      >
        <Text className={"text-2xl text-fontColor font-semibold"}>
          {reader.deviceType}
        </Text>
      </TouchableOpacity>
    );
  }

  function SelectedReader({ reader }: { reader: Reader.Type }) {
    return (
      <View
        className="flex flex-row justify-between rounded-xl px-12 py-6 border-b-[rgba(0,0,0,0.1)] border-b bg-zorgoPurple"

      >
        <View className="">
          {reader.batteryLevel && (
            <View className="flex flex-row items-center gap-2">
              <Text className="text-white ">
                {(reader.batteryLevel * 100).toFixed(0)}%
              </Text>



            </View>
          )}

          <Text className="text-2xl text-white font-semibold">
            {reader.deviceType}
          </Text>
        </View>

        <View className="flex flex-row gap-4 items-center">
          <TouchableOpacity onPress={() => {
            disconnectReader(terminal);
          }} className="rounded-xl bg-white w-14 h-14" style={styles.shadow}>
            <Text className="text-2xl text-black font-bold text-center h-full align-middle">X</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => {
            rebootReader(terminal);
          }} className="rounded-xl bg-white w-14 h-14 justify-center items-center" style={styles.shadow}>
            <Image className="h-10 w-10 text-black" source={require("./assets/icons/restart.png")} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  shadow: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
});
