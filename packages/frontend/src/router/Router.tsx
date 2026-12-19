import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export interface RouterContextValue {
  path: string;
  navigate: (to: string) => void;
}

const defaultContextValue: RouterContextValue = {
  path: typeof window !== 'undefined' ? window.location.pathname || '/' : '/',
  navigate: () => {}
};

const RouterContext = createContext<RouterContextValue>(defaultContextValue);

export const useRouter = (): RouterContextValue => {
  return useContext(RouterContext) || defaultContextValue;
};

export interface RouterProps {
  children?: React.ReactNode | ((path: string, navigate: (to: string) => void) => React.ReactNode);
}

export const Router: React.FC<RouterProps> = ({ children }) => {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return typeof window !== 'undefined' ? window.location.pathname || '/' : '/';
  });

  const navigate = useCallback((to: string) => {
    if (typeof window !== 'undefined') {
      if (to === currentPath) return;
      window.history.pushState(null, '', to);
      setCurrentPath(to);
      window.scrollTo(0, 0);
    }
  }, [currentPath]);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const renderedChildren = typeof children === 'function' ? children(currentPath, navigate) : children;

  return (
    <RouterContext.Provider value={{ path: currentPath, navigate }}>
      {renderedChildren}
    </RouterContext.Provider>
  );
};
