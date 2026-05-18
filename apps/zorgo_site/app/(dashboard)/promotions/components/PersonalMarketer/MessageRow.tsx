import { PromoMessage } from "@zorgo/universal";
import { MailCheck, AlertCircle } from "lucide-react";

export default function MessageRow({ message }: { message: PromoMessage }) {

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
        status: PromoMessage["status"],
        orderValue?: number
    ) {
        switch (status) {
            case "ordered":
                return `Ordered value of $${(orderValue! / 100).toFixed(2)}`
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
            ">

            <div className="flex-1  w-full h-full flex flex-row ">

                <div className="flex-1 h-full flex content-center justify-center items-center">

                    {message.status !== "error" && (
                        <MailCheck className="h-[60%] w-[60%]" />
                    )}
                    {message.status === "error" && (
                        <AlertCircle className="h-[60%] w-[60%]" />
                    )}
                </div>


                <div className="flex-[2]  h-full">

                    <TextCol text={message.date_sent_at!.toLocaleString()} />

                </div>

            </div>



            <div className="flex-1 w-full h-full flex flex-row">
                <div className="flex-1 h-full">
                    <TextCol text={`${message.customer_first_name} ${message.customer_last_name} `} />
                </div>
                <div className="flex-1 h-full">
                    <TextCol text={getStatusValue(message.status, message.order_value)} />
                </div>
            </div>



        </div >
    )
}