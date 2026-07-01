import React from 'react';
import { createStackNavigator, TransitionPresets } from '@react-navigation/stack';

import LibraryScreen from '../screens/library/LibraryScreen';
import PromptDetailScreen from '../screens/PromptDetailScreen';
import UserProfileScreen from '../screens/UserProfileScreen';
import ContextDetailScreen from '../screens/ContextDetailScreen';

const Stack = createStackNavigator();

export default function LibraryStack() {
  return (
    <Stack.Navigator
      id="LibraryStack"
      initialRouteName="Library"
      screenOptions={{
        headerShown: false,
        gestureEnabled: true,
        ...TransitionPresets.SlideFromRightIOS,
      }}
    >
      <Stack.Screen name="Library" component={LibraryScreen} />
      <Stack.Screen name="PromptDetail" component={PromptDetailScreen} />
      <Stack.Screen name="UserProfile" component={UserProfileScreen} />
      <Stack.Screen name="ContextDetail" component={ContextDetailScreen} />
    </Stack.Navigator>
  );
}