import React from 'react';
import { createStackNavigator, TransitionPresets } from '@react-navigation/stack';

// Tes écrans
import FeedScreen from '../screens/feed/FeedScreen';
import NotificationsScreen from '../screens/feed/notifications/NotificationsScreen';
import NewPostScreen from '../screens/feed/create/NewPostScreen';
import ReviewPostScreen from '../screens/feed/create/ReviewPostScreen'; 

const Stack = createStackNavigator();

export default function FeedStack() {
  return (
    <Stack.Navigator 
      id="FeedStack"
      initialRouteName="Feed"
      screenOptions={{ 
        headerShown: false,
        gestureEnabled: true,
        cardStyle: { paddingTop: 0 },
        ...TransitionPresets.SlideFromRightIOS 
      }}
    >
      <Stack.Screen name="Feed" component={FeedScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="NewPost" component={NewPostScreen} />
      <Stack.Screen name="ReviewPost" component={ReviewPostScreen} />
    </Stack.Navigator>
  );
}