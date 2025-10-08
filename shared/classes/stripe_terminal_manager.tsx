import { discoverReaders, initialize, setConnectionToken } from '@stripe/stripe-terminal-react-native/src/functions';
import { Reader, DiscoverReadersParams, InitParams, useStripeTerminal, } from '@stripe/stripe-terminal-react-native';
import React, { useEffect } from 'react';
import { PermissionsAndroid } from 'react-native';
import { StripeTerminalProvider } from '@stripe/stripe-terminal-react-native';

interface StripeTerminalStatePort {
    /*
    if you'd like, you can set any zustand actions here
    because ive written this class to be generic and used between any of our tech,
    you assign specific zustand actions to the class when initializing
    some examples from cart_manager:

    addItemToCart: (item: OrderItem) => void;
    removeItemFromCart: (item: OrderItem) => void;
    updateItemInCart: (item: OrderItem, index: number) => void;

    */
    setDiscoveredReaders: (readers: Reader.Type[]) => void; // set discovered readers in zustand
    onDidDisconnect: (result: any) => void; // set discovered readers in zustand
    updateCurrentProgress: (progress: string) => void; // set current progress in zustand
    onDidFinishInstallingUpdate: (error: any) => void; // set current progress in zustand
    onDidStartInstallingUpdate: (update: any) => void; // set current progress in zustand
}

// props the class needs to take in to initialize
type Props = {
    store: StripeTerminalStatePort;
    backendUrl: string;
    logLevel: InitParams;
    discoverReadersParams: DiscoverReadersParams;
}

export class StripeTerminalManager extends React.Component<Props> {

    // import the store to manipulate readers and everything
    private readonly store: StripeTerminalStatePort;

    // zorgotech or whatever
    private readonly backendUrl: string;

    // this is an enum that tells how much logging we want
    private readonly logLevel: InitParams;

    // when initializing the class you can pass things like bluetooth, usb, and how long it takes to timeout
    private readonly discoverReadersParams: DiscoverReadersParams;

    constructor(props: Props) {
        super(props);
        this.store = props.store;
        this.backendUrl = props.backendUrl;
        this.logLevel = props.logLevel;
        this.discoverReadersParams = props.discoverReadersParams;
    }

    public async start(): Promise<void> {
        await this.permissions();
        await setConnectionToken(await this.fetchTokenProvider());
        await initialize({ logLevel: this.logLevel.logLevel });
    }

    public async stop(): Promise<void> {
    }

    private async permissions(): Promise<void> {
        try {
            const granted = await PermissionsAndroid.request(
                PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
                {
                    title: 'Location Permission',
                    message: 'Stripe Terminal needs access to your location',
                    buttonPositive: 'Accept',
                }
            );
            if (granted === PermissionsAndroid.RESULTS.GRANTED) {
                console.log('You can use the Location');
            } else {
                console.error(
                    'Location services are required to connect to a reader.'
                );
            }
        } catch { }
    }


    private fetchTokenProvider = async () => {
        const res = await fetch(`${this.backendUrl}/connection_token`, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
        const { secret } = await res.json();
        return secret;
    };


    render(): React.ReactNode {
        const params = this.discoverReadersParams;
        const store = this.store;

        /*
        if you'll notice, we can
        expose all the stripe events
        back to zustand by making a "component"

        this allows us to interact with the terminal
        any way we please without building around
        the component

        this also SHOULD follow react rules etc
        */


        const handleDiscoverReaders = async () => {
            const { error } = await discoverReaders({
                discoveryMethod: params.discoveryMethod,
            });

            if (error) {
                console.log(error);
            }
        };

        function Terminal() {
            const terminal = useStripeTerminal({
                onDidDisconnect: (result) => {
                    store.onDidDisconnect(result);
                },
                onDidReportReaderSoftwareUpdateProgress: (progress) => {
                    store.updateCurrentProgress((Number(progress) * 100).toFixed(0).toString());
                },
                onDidFinishInstallingUpdate: ({ error }) => {
                    store.onDidFinishInstallingUpdate(error);
                },
                onDidStartInstallingUpdate: (update) => {
                    store.onDidStartInstallingUpdate(update);
                },
            });


            useEffect(() => {
                handleDiscoverReaders();
                terminal.initialize();
            }, []);


            return (
                <></>
            )
        }
        return (
            <StripeTerminalProvider tokenProvider={this.fetchTokenProvider}>
                <Terminal />
            </StripeTerminalProvider>
        )
    }

}