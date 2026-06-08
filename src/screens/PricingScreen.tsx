import React from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function PricingScreen() {
  const handleSubscribe = (plan: string) => {
    Alert.alert(`Abonnement ${plan}`, `Redirection vers la passerelle sécurisée Stripe pour l'offre ${plan}.`);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 50 }}>
      <Text style={styles.title}>Pricing Plans</Text>
      <Text style={styles.subtitle}>Des résultats d'IA optimisés, sans limite de volume.</Text>

      {/* Plan Free */}
      <View style={styles.tierCard}>
        <Text style={styles.tierName}>Free</Text>
        <Text style={styles.tierPrice}>0 €<Text style={styles.tierPeriod}> / mois</Text></Text>
        <Text style={styles.tierDesc}>Parfait pour tester l'optimisation au quotidien.</Text>
        
        <View style={styles.divider} />
        <View style={styles.featureRow}><Ionicons name="checkmark" size={16} color="#34C759" /><Text style={styles.featureText}>20 requêtes par jour</Text></View>
        <View style={styles.featureRow}><Ionicons name="checkmark" size={16} color="#34C759" /><Text style={styles.featureText}>Personas standards</Text></View>
      </View>

      {/* Plan Premium - En vedette */}
      <View style={[styles.tierCard, styles.premiumCard]}>
        <View style={styles.badgeRow}>
          <Text style={styles.tierName}>Premium</Text>
          <Text style={styles.popularBadge}>Populaire</Text>
        </View>
        <Text style={styles.tierPrice}>9,99 €<Text style={styles.tierPeriod}> / mois</Text></Text>
        <Text style={styles.tierDesc}>Pour les professionnels et créateurs de contenus.</Text>
        
        <View style={styles.divider} />
        <View style={styles.featureRow}><Ionicons name="checkmark" size={16} color="#34C759" /><Text style={styles.featureText}>Requêtes illimitées</Text></View>
        <View style={styles.featureRow}><Ionicons name="checkmark" size={16} color="#34C759" /><Text style={styles.featureText}>Moteurs d'IA Avancés (GPT-4o, Claude)</Text></View>
        <View style={styles.featureRow}><Ionicons name="checkmark" size={16} color="#34C759" /><Text style={styles.featureText}>Support prioritaire DATALIA</Text></View>

        <TouchableOpacity style={styles.premiumBtn} onPress={() => handleSubscribe('Premium')}>
          <Text style={styles.premiumBtnText}>Passer au Premium</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0C', padding: 20, paddingTop: 60 },
  title: { fontSize: 24, fontWeight: '800', color: '#fff', marginBottom: 6 },
  subtitle: { color: '#636366', fontSize: 14, marginBottom: 25 },
  tierCard: { backgroundColor: '#121214', borderWidth: 1, borderColor: '#1E1E22', borderRadius: 14, padding: 20, marginBottom: 20 },
  premiumCard: { borderColor: '#007AFF', backgroundColor: '#161B22' },
  badgeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  popularBadge: { backgroundColor: '#007AFF', color: '#fff', fontSize: 10, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, textTransform: 'uppercase' },
  tierName: { color: '#fff', fontSize: 18, fontWeight: '700' },
  tierPrice: { color: '#fff', fontSize: 28, fontWeight: '800', marginVertical: 8 },
  tierPeriod: { fontSize: 14, color: '#636366', fontWeight: '400' },
  tierDesc: { color: '#8E8E93', fontSize: 13, marginBottom: 16 },
  divider: { height: 1, backgroundColor: '#2C2C30', marginVertical: 14 },
  featureRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  featureText: { color: '#E5E5EA', fontSize: 13, marginLeft: 8 },
  premiumBtn: { backgroundColor: '#007AFF', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 15 },
  premiumBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 }
});