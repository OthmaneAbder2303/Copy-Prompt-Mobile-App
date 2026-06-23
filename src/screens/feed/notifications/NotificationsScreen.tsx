import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';

export default function NotificationsScreen() {
  return (
    <ScrollView className="flex-1 bg-white p-5">
      <Text className="text-lg font-bold mb-4">Pending Invites</Text>
      <View className="bg-gray-50 p-4 rounded-lg mb-6">
        <Text>User X wants to connect</Text>
        <View className="flex-row gap-2 mt-2">
          <TouchableOpacity className="bg-black px-4 py-1 rounded"><Text className="text-white">Confirm</Text></TouchableOpacity>
          <TouchableOpacity className="border px-4 py-1 rounded"><Text>Delete</Text></TouchableOpacity>
        </View>
      </View>

      <Text className="text-lg font-bold mb-4">Notifications</Text>
      <Text>User Y liked your prompt...</Text>
      
      <Text className="text-lg font-bold mt-6 mb-4">Suggestions</Text>
      <Text>User Z (Follow)</Text>
    </ScrollView>
  );
}