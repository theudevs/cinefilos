import React from 'react';
import { StatusBar } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/auth/AuthProvider';
import { AppRoutes, type RootParamList } from './src/navigation/AppRoutes';
import { CheckoutProvider } from './src/checkout/CheckoutProvider';
import { MovieNotificationsProvider } from './src/notifications/MovieNotificationsProvider';
import { MovieNotice } from './src/components/MovieNotice';

const navigationRef = createNavigationContainerRef<RootParamList>();

export default function App() {
  return <SafeAreaProvider>
    <AuthProvider>
      <CheckoutProvider>
        <MovieNotificationsProvider>
          <NavigationContainer ref={navigationRef}>
            <StatusBar barStyle="light-content" />
            <AppRoutes />
            <MovieNotice onSelectFilm={(filmeId) => {
              if (navigationRef.isReady()) navigationRef.navigate('Filme', { filmeId });
            }} />
          </NavigationContainer>
        </MovieNotificationsProvider>
      </CheckoutProvider>
    </AuthProvider>
  </SafeAreaProvider>;
}
