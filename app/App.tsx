import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useVoiceLoop, type VoiceState } from './src/hooks/useVoiceLoop';

const LABELS: Record<VoiceState, string> = {
  idle: 'Hold to talk',
  listening: 'Listening…',
  thinking: 'Thinking…',
  speaking: 'Speaking… (hold to interrupt)',
};

const COLORS: Record<VoiceState, string> = {
  idle: '#2a2a2e',
  listening: '#d6336c',
  thinking: '#f08c00',
  speaking: '#2f9e44',
};

export default function App() {
  useKeepAwake(); // milestone 1 only: keep the screen on while testing
  const { state, heard, reply, error, startListening, stopListening } = useVoiceLoop();

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <Text style={styles.title}>Scouter</Text>

      <ScrollView style={styles.transcript} contentContainerStyle={{ gap: 16 }}>
        {heard ? (
          <View>
            <Text style={styles.who}>You</Text>
            <Text style={styles.text}>{heard}</Text>
          </View>
        ) : null}
        {reply ? (
          <View>
            <Text style={styles.who}>Scouter</Text>
            <Text style={styles.text}>{reply}</Text>
          </View>
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <Pressable
        onPressIn={startListening}
        onPressOut={stopListening}
        style={[styles.button, { backgroundColor: COLORS[state] }]}
        accessibilityRole="button"
        accessibilityLabel="Push to talk"
      >
        <Text style={styles.buttonText}>{LABELS[state]}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000', padding: 20, paddingTop: 48 },
  title: { color: '#fff', fontSize: 22, fontWeight: '600', marginBottom: 12 },
  transcript: { flex: 1 },
  who: { color: '#888', fontSize: 12, textTransform: 'uppercase', marginBottom: 2 },
  text: { color: '#eee', fontSize: 20, lineHeight: 28 },
  error: { color: '#ff6b6b', fontSize: 16 },
  button: {
    height: 220,
    borderRadius: 110,
    alignSelf: 'center',
    width: 220,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 24,
  },
  buttonText: { color: '#fff', fontSize: 20, fontWeight: '600', textAlign: 'center', paddingHorizontal: 16 },
});
