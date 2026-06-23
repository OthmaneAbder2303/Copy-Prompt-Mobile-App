import React, { createContext, useContext, useState } from 'react';

type TabBarContextType = {
  isVisible: boolean;
  show: () => void;
  hide: () => void;
};

const TabBarVisibilityContext = createContext<TabBarContextType>({
  isVisible: true,
  show: () => {},
  hide: () => {},
});

export function TabBarVisibilityProvider({ children }: { children: React.ReactNode }) {
  const [isVisible, setIsVisible] = useState(true);
  const show = () => setIsVisible(true);
  const hide = () => setIsVisible(false);

  return (
    <TabBarVisibilityContext.Provider value={{ isVisible, show, hide }}>
      {children}
    </TabBarVisibilityContext.Provider>
  );
}

export function useTabBarVisibility() {
  return useContext(TabBarVisibilityContext);
}
