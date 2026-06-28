import { createStackNavigator, TransitionPresets } from '@react-navigation/stack';
import DiscoverScreen from '../screens/discover/DiscoverScreen';
import UserProfileScreen from '../screens/UserProfileScreen'; // Importe le nouveau fichier
import PromptDetailScreen from '../screens/PromptDetailScreen';
import ContextDetailScreen from '../screens/ContextDetailScreen';

const Stack = createStackNavigator();

export default function DiscoverStack() {
  return (
    <Stack.Navigator 
      id="DiscoverStack" // Ajoute cette ligne ici
      screenOptions={{ 
        headerShown: false,
        gestureEnabled: true,
        ...TransitionPresets.SlideFromRightIOS 
      }}
    >
      <Stack.Screen name="Discover" component={DiscoverScreen} />
      <Stack.Screen name="UserProfile" component={UserProfileScreen} />
      <Stack.Screen name="PromptDetail" component={PromptDetailScreen} />
      <Stack.Screen name="ContextDetail" component={ContextDetailScreen} />
    </Stack.Navigator>
  );
}