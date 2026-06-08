import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView } from 'react-native';
import { mockPersonas, Persona } from '../utils/mockData';

interface KeyboardProps {
  onKeyPress: (char: string) => void;
  onDelete: () => void;
  onEnhance: () => void;
  currentText: string;
}

export default function CustomKeyboardUI({ onKeyPress, onDelete, onEnhance, currentText }: KeyboardProps) {
  const rows = [
    ['A', 'Z', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['Q', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M'],
    ['W', 'X', 'C', 'V', 'B', 'N', ',', '.', '!', '?']
  ];

  return (
    <View style={styles.keyboardContainer}>
      {/* Barre d'outils supérieure : Sélection de Persona en un tap */}
      <View style={styles.toolbar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {mockPersonas.map((p) => (
            <TouchableOpacity key={p.id} style={[styles.personaBadge, { backgroundColor: p.color }]}>
              <Text style={styles.personaBadgeText}>{p.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        
        {/* Bouton IA Action */}
        <TouchableOpacity style={styles.enhanceBtn} onPress={onEnhance}>
          <Text style={styles.enhanceBtnText}>✨ Optimiser</Text>
        </TouchableOpacity>
      </View>

      {/* Rendu des touches du clavier */}
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((char) => (
            <TouchableOpacity key={char} style={styles.key} onPress={() => onKeyPress(char)}>
              <Text style={styles.keyText}>{char}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ))}

      {/* Barre d'espace et Supprimer */}
      <View style={styles.row}>
        <TouchableOpacity style={[styles.key, styles.specialKey]} onPress={() => onKeyPress(' ')}>
          <Text style={styles.keyText}>Espace</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.key, styles.deleteKey]} onPress={onDelete}>
          <Text style={styles.keyText}>⌫</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: { backgroundColor: '#1a1a1a', paddingVertical: 10, position: 'absolute', bottom: 0, left: 0, right: 0 },
  toolbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: '#2a2a2a' },
  personaBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, marginRight: 8 },
  personaBadgeText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  enhanceBtn: { backgroundColor: '#007AFF', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, marginLeft: 'auto' },
  enhanceBtnText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  row: { flexDirection: 'row', justifyContent: 'center', marginVertical: 4 },
  key: { backgroundColor: '#333', flex: 1, marginHorizontal: 3, height: 42, borderRadius: 5, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.3, shadowRadius: 1, elevation: 2 },
  keyText: { color: '#fff', fontSize: 16, fontWeight: '500' },
  specialKey: { flex: 2, backgroundColor: '#444' },
  deleteKey: { flex: 1, backgroundColor: '#555' }
});