// TerminalContext.js
import React, { createContext, useContext } from 'react';
import { useStripeTerminal, StripeTerminalProvider } from '@stripe/stripe-terminal-react-native';
import useStripeStore from '../store/stripeStore';

// Creates context so that the terminal can be accessed from any component
const TerminalContext = createContext<ReturnType<typeof useStripeTerminal> | null>(null);

export const StripeWrapper = ({ children }: { children: React.ReactNode }) => {
  
    // OBEDIENT stripe terminal object that follows the rules of hooks + sdk
    const terminal = useStripeTerminal({
        // Add callbacks as needed
  });

  return (
    <StripeTerminalProvider tokenProvider={useStripeStore.getState().getConnectionToken}>
        <TerminalContext.Provider value={terminal}>
        {children}
        </TerminalContext.Provider>
    </StripeTerminalProvider>
  );
};

// Hook to use terminal
export const terminal = () => useContext(TerminalContext);