import { createStackNavigator, TransitionPresets } from '@react-navigation/stack';
import UserProfileScreen from '../screens/UserProfileScreen';
import PromptDetailScreen from '../screens/PromptDetailScreen';
import ContextDetailScreen from '../screens/ContextDetailScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';

const Stack = createStackNavigator();

export default function ProfileStack() {
  return (
    <Stack.Navigator
      id="ProfileStack"
      screenOptions={{
        headerShown: false,
        gestureEnabled: true,
        ...TransitionPresets.SlideFromRightIOS,
      }}
    >
      <Stack.Screen name="Profile" component={ProfileScreen} />
      <Stack.Screen name="PromptDetail" component={PromptDetailScreen} />
      <Stack.Screen name="ContextDetail" component={ContextDetailScreen} />
      <Stack.Screen name="UserProfile" component={UserProfileScreen} />
    </Stack.Navigator>
  );
}