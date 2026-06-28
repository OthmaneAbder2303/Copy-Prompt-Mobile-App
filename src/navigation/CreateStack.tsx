import React from 'react';
import { createStackNavigator, TransitionPresets } from '@react-navigation/stack';

// Tes écrans
import CreateScreen from '../screens/create/CreateScreen';
import PromptDetailScreen from '../screens/PromptDetailScreen';
import ContextDetailScreen from '../screens/ContextDetailScreen';

const Stack = createStackNavigator();

export default function CreateStack() {
  return (
    <Stack.Navigator 
      id="CreateStack"
      initialRouteName="Create"
      screenOptions={{ 
        headerShown: false,
        gestureEnabled: true,
        ...TransitionPresets.SlideFromRightIOS 
      }}
    >
      <Stack.Screen name="Create" component={CreateScreen} />
      <Stack.Screen name="PromptDetail" component={PromptDetailScreen} />
      <Stack.Screen name="ContextDetail" component={ContextDetailScreen} />
    </Stack.Navigator>
  );
}