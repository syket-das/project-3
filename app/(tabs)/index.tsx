import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase, Database } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import {
  MapPin,
  Clock,
  CircleCheck as CheckCircle,
  Circle as XCircle,
} from 'lucide-react-native';

type ParkingSpot = Database['public']['Tables']['parking_spots']['Row'];

export default function MapScreen() {
  const [spots, setSpots] = useState<ParkingSpot[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSpot, setSelectedSpot] = useState<ParkingSpot | null>(null);
  const { user } = useAuth();

  useEffect(() => {
    fetchSpots();

    // Subscribe to real-time updates
    const subscription = supabase
      .channel('parking_spots_channel')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'parking_spots',
        },
        () => {
          fetchSpots();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const fetchSpots = async () => {
    try {
      const { data, error } = await supabase
        .from('parking_spots')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setSpots(data || []);
    } catch (error) {
      console.error('Error fetching spots:', error);
      Alert.alert('Error', 'Failed to load parking spots');
    } finally {
      setLoading(false);
    }
  };

  const bookSpot = async (spot: ParkingSpot) => {
    if (!user) return;

    try {
      const startTime = new Date();
      const endTime = new Date(startTime.getTime() + 2 * 60 * 60 * 1000); // 2 hours

      const { error } = await supabase.from('bookings').insert({
        user_id: user.id,
        spot_id: spot.id,
        start_time: startTime.toISOString(),
        end_time: endTime.toISOString(),
        status: 'confirmed',
      });

      if (error) throw error;

      Alert.alert('Success', 'Parking spot booked successfully!');
      setSelectedSpot(null);
      fetchSpots();
    } catch (error) {
      console.error('Error booking spot:', error);
      Alert.alert('Error', 'Failed to book parking spot');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading parking spots...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return <View style={styles.container}></View>;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Nearby Parking</Text>
        <Text style={styles.subtitle}>
          {spots.filter((s) => s.is_available).length} spots available
        </Text>
      </View>

      <ScrollView style={styles.spotsList} showsVerticalScrollIndicator={false}>
        {spots.map((spot) => (
          <TouchableOpacity
            key={spot.id}
            style={[
              styles.spotCard,
              !spot.is_available && styles.unavailableSpot,
              selectedSpot?.id === spot.id && styles.selectedSpot,
            ]}
            onPress={() => setSelectedSpot(spot)}
          >
            <View style={styles.spotHeader}>
              <View style={styles.spotInfo}>
                <Text style={styles.spotTitle}>{spot.title}</Text>
                <Text style={styles.spotDescription}>{spot.description}</Text>
              </View>
              <View style={styles.availabilityBadge}>
                {spot.is_available ? (
                  <CheckCircle size={20} color="#059669" />
                ) : (
                  <XCircle size={20} color="#DC2626" />
                )}
              </View>
            </View>

            <View style={styles.spotDetails}>
              <View style={styles.locationInfo}>
                <MapPin size={16} color="#6B7280" />
                <Text style={styles.locationText}>
                  {spot.latitude.toFixed(4)}, {spot.longitude.toFixed(4)}
                </Text>
              </View>
              <Text
                style={[
                  styles.statusText,
                  spot.is_available
                    ? styles.availableText
                    : styles.unavailableText,
                ]}
              >
                {spot.is_available ? 'Available' : 'Occupied'}
              </Text>
            </View>

            {selectedSpot?.id === spot.id && spot.is_available && (
              <View style={styles.bookingSection}>
                <View style={styles.bookingInfo}>
                  <Clock size={16} color="#2563EB" />
                  <Text style={styles.bookingText}>Book for 2 hours</Text>
                </View>
                <TouchableOpacity
                  style={styles.bookButton}
                  onPress={() => bookSpot(spot)}
                >
                  <Text style={styles.bookButtonText}>Book Now</Text>
                </TouchableOpacity>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
  },
  header: {
    paddingHorizontal: 24,
    paddingVertical: 20,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
  },
  spotsList: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  spotCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  unavailableSpot: {
    opacity: 0.7,
  },
  selectedSpot: {
    borderColor: '#2563EB',
    borderWidth: 2,
  },
  spotHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  spotInfo: {
    flex: 1,
    marginRight: 12,
  },
  spotTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  spotDescription: {
    fontSize: 14,
    color: '#6B7280',
  },
  availabilityBadge: {
    padding: 4,
  },
  spotDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  availableText: {
    color: '#059669',
  },
  unavailableText: {
    color: '#DC2626',
  },
  bookingSection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bookingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bookingText: {
    fontSize: 14,
    color: '#2563EB',
    marginLeft: 6,
    fontWeight: '500',
  },
  bookButton: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 8,
  },
  bookButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
