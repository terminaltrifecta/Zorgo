import { MessageResult } from "@zorgo/universal";
import { MailCheck, AlertCircle } from "lucide-react";
import { format } from "date-fns";

export default function MessageRow({ message, onPress }: { message: MessageResult, onPress: () => void }) {

    // subcomponent for rendering text
    function TextCol({ text }: { text: string }) {
        return (
            <div className="w-full h-full
             text-center content-center items-center
             flex-1
              text-[20px] font-semibold
             wrap 
              ">
                {text}
            </div>
        )
    }


    function getStatusValue(
        status: MessageResult["status"],
        orderValue?: MessageResult["order_value"]
    ) {
        switch (status) {
            case "ordered":
                if (orderValue && orderValue > 0) {
                    return `Spent $${(orderValue! / 100).toFixed(2)}`
                } else {
                    return "Abandoned Cart";
                }
            case "clicked":
                return "Browsed website"
            case "ignored":
                return "Ignored";
            case "error":
                return "Error sending message";
            default:
                return "Unknown";
        }
    }



    return (
        <div className=" rounded-2xl bg-lighterBg border-2 border-transparent flex flex-row w-full h-full
            text-left whitespace-normal transition-all hover:border-faintWhite hover:-translate-y-[2px] 
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/20
            overflow-clip
            cursor-pointer
            "
            onClick={onPress}
        >

            <div className="flex-1  w-full h-full flex flex-row ">

                <div className="flex-1 h-full flex content-center justify-center items-center">

                    {message.status !== "error" && (
                        <MailCheck className="h-[50%] w-[50%]" />
                    )}
                    {message.status === "error" && (
                        <AlertCircle className="h-[50%] w-[50%]" />
                    )}
                </div>


                <div className="flex-[2]  h-full">

                    <TextCol text={format(message.sent_at!, "MM/dd/yyyy hh:mm a")} />

                </div>

            </div>



            <div className="flex-1 w-full h-full flex flex-row">
                <div className="flex-1 h-full">
                    <TextCol text={`${message.first_name} ${message.last_name} `} />
                </div>
                <div className="flex-1 h-full">
                    <TextCol text={getStatusValue(message.status, message.order_value)} />
                </div>
            </div>



        </div >
    )
}