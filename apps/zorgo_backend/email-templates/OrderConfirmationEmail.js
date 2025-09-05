"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderConfirmationEmail = void 0;
const components_1 = require("@react-email/components");
const React = __importStar(require("react"));
const baseUrl = process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "https://localhost:3002";
const OrderConfirmationEmail = ({ order, restaurant, subtotal, tax, total, orderNumber, }) => {
    const customerName = `${order.customer.first_name} ${order.customer.last_name}`;
    const readyTime = order.requested_time
        ? new Date(order.requested_time * 1000).toLocaleTimeString()
        : "Soon";
    const previewText = `Order at ${restaurant.name} was successful!`;
    return (React.createElement(components_1.Html, null,
        " ",
        React.createElement(components_1.Head, null),
        " ",
        React.createElement(components_1.Preview, null, previewText),
        " ",
        React.createElement(components_1.Tailwind, null,
            " ",
            React.createElement(components_1.Body, { className: "bg-white my-auto mx-auto font-sans px-2 text-center" },
                " ",
                React.createElement(components_1.Container, { className: "border border-solid border-[#eaeaea] rounded my-[40px] mx-auto p-[20px] max-w-[465px]" },
                    " ",
                    React.createElement(components_1.Section, { className: "mt-[32px]" },
                        " ",
                        React.createElement(components_1.Img, { src: `${baseUrl}/static/assets/amigoslogo.png`, width: "100", height: "80", alt: "Amigos Street Tacos", className: "my-0 mx-auto" }),
                        " "),
                    " ",
                    React.createElement(components_1.Heading, { className: "text-black text-[24px] font-normal text-center p-0 my-[30px] mx-0" },
                        " ",
                        "We have received your order for ",
                        React.createElement("strong", null, restaurant.name),
                        " ",
                        "at ",
                        React.createElement("strong", null, restaurant.locationName),
                        " "),
                    " ",
                    React.createElement(components_1.Text, { className: "text-black text-[14px] leading-[24px]" },
                        " ",
                        "Hello ",
                        customerName,
                        ".",
                        " "),
                    " ",
                    React.createElement(components_1.Section, null,
                        " ",
                        order.items.map((item, index) => {
                            const itemTotal = item.price * item.quantity;
                            const selectionsTotal = item.selections?.reduce((sum, ruleSelection) => {
                                return sum + ruleSelection.selections.reduce((selSum, selection) => {
                                    return selSum + (selection.upcharge * selection.quantity);
                                }, 0);
                            }, 0) || 0;
                            return (React.createElement(components_1.Section, { key: index, className: "m-2 border-2 border-black" },
                                " ",
                                React.createElement(components_1.Text, { className: "m-0" },
                                    " ",
                                    item.quantity,
                                    " x ",
                                    React.createElement("strong", null,
                                        "Item ",
                                        item.item_id),
                                    " - $",
                                    " ",
                                    ((itemTotal + selectionsTotal) / 100).toFixed(2),
                                    " "),
                                " ",
                                item.notes && (React.createElement(components_1.Text, { className: "m-0" },
                                    " ",
                                    React.createElement("em", null, item.notes),
                                    " ")),
                                " ",
                                React.createElement(components_1.Section, null,
                                    " ",
                                    item.selections?.map((ruleSelection, ruleIndex) => (React.createElement("div", { key: ruleIndex },
                                        React.createElement(components_1.Text, { className: "m-0 font-semibold" },
                                            "Rule ",
                                            ruleSelection.rule_id,
                                            ":"),
                                        ruleSelection.selections.map((selection, selIndex) => (React.createElement(components_1.Row, { key: selIndex },
                                            " ",
                                            React.createElement(components_1.Text, { className: "m-0 ml-2" },
                                                " ",
                                                selection.quantity,
                                                "x ",
                                                selection.type,
                                                " ",
                                                selection.id,
                                                " ",
                                                selection.upcharge > 0 &&
                                                    " - $" + (selection.upcharge / 100).toFixed(2),
                                                " "),
                                            " ")))))),
                                    " "),
                                " ",
                                React.createElement(components_1.Hr, { className: "border border-solid border-[#eaeaea]  mx-0 w-full" }),
                                " "));
                        }),
                        " "),
                    " ",
                    React.createElement(components_1.Section, { className: "" },
                        " ",
                        React.createElement(components_1.Text, { className: "text-lg m-0" },
                            " ",
                            "Subtotal: $",
                            (subtotal / 100).toFixed(2),
                            " "),
                        " ",
                        React.createElement(components_1.Text, { className: "text-lg m-0" },
                            " ",
                            "Tax: $",
                            (tax / 100).toFixed(2),
                            " "),
                        " ",
                        React.createElement(components_1.Text, { className: "text-lg m-0" },
                            " ",
                            React.createElement("strong", null, "Total:"),
                            " $",
                            (total / 100).toFixed(2),
                            " "),
                        " "),
                    " ",
                    React.createElement(components_1.Hr, { className: "border border-solid border-[#eaeaea] my-[26px] mx-0 w-full" }),
                    " ",
                    React.createElement(components_1.Section, { className: "text-center" },
                        " ",
                        React.createElement("table", { className: "w-full" },
                            " ",
                            React.createElement("tr", { className: "w-full" },
                                " ",
                                React.createElement("td", { align: "center" },
                                    " ",
                                    React.createElement(components_1.Img, { alt: "Amigos Street Tacos Logo", height: "42", src: `${baseUrl}/static/assets/amigoslogo.png` }),
                                    " "),
                                " "),
                            " ",
                            React.createElement("tr", null,
                                " ",
                                React.createElement("td", { align: "center" },
                                    " ",
                                    React.createElement(components_1.Text, { className: "m-0 font-bold" },
                                        " ",
                                        "Online ordering system locally developed by Zorgo.",
                                        " "),
                                    " ",
                                    React.createElement(components_1.Text, { className: "m-0 text-gray-500" },
                                        " ",
                                        "Continue ordering online to support local businesses!",
                                        " "),
                                    " ",
                                    React.createElement(components_1.Text, { className: "m-0 font-bold" },
                                        " ",
                                        "Your order will be ready at ",
                                        readyTime,
                                        "!",
                                        " "),
                                    " "),
                                " "),
                            " "),
                        " "),
                    " "),
                " "),
            " "),
        " "));
};
exports.OrderConfirmationEmail = OrderConfirmationEmail;
exports.default = exports.OrderConfirmationEmail;
//# sourceMappingURL=OrderConfirmationEmail.js.map