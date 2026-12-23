import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { EmptyStateView, ErrorStateView, LoadingView } from '../components/CommonUI';
import { AppColors, Radius } from '../constants/theme';
import { useAppState } from '../context/AppContext';
import { RescueMessageModel } from '../models/types';
import { RootStackParamList } from '../navigation/AppNavigator';
import { DatabaseService } from '../services/databaseService';
import { supabase } from '../services/supabase';

type Props = NativeStackScreenProps<RootStackParamList, 'RescueChat'>;

export const RescueChatScreen: React.FC<Props> = ({ route }) => {
  const { rescueCase } = route.params;
  const { currentUser } = useAppState();
  const [messages, setMessages] = useState<RescueMessageModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<RescueMessageModel>>(null);

  const load = useCallback(async () => {
    const res = await DatabaseService.fetchMessages(rescueCase.id);
    setLoading(false);
    if (res.isFailure) {
      setError(res.error ?? 'Failed to load messages.');
    } else {
      setError(null);
      setMessages(res.data ?? []);
    }
  }, [rescueCase.id]);

  useEffect(() => {
    load();
    const channel = supabase
      .channel(`public:rescue_messages:${rescueCase.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'rescue_messages',
          filter: `case_id=eq.${rescueCase.id}`,
        },
        () => load(),
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [load, rescueCase.id]);

  const send = async () => {
    if (!text.trim() || !currentUser || sending) return;
    setSending(true);
    const res = await DatabaseService.sendMessage({
      caseId: rescueCase.id,
      senderId: currentUser.id,
      message: text.trim(),
    });
    setSending(false);
    if (res.isFailure) {
      Alert.alert('Error', res.error ?? 'Failed to send message.');
    } else {
      setText('');
      load();
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      {loading ? (
        <LoadingView message="Loading chat..." />
      ) : error ? (
        <ErrorStateView message={error} onRetry={load} />
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          ListEmptyComponent={
            <EmptyStateView
              icon="chatbubbles-outline"
              title="No messages yet"
              message="Coordinate directly with the citizen, rescuer, or vet here."
            />
          }
          renderItem={({ item }) => {
            const isMe = item.senderId === currentUser?.id;
            return (
              <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleOther]}>
                {!isMe ? (
                  <Text style={styles.sender}>
                    {item.senderName ?? 'Member'} ({(item.senderRole ?? '').toUpperCase()})
                  </Text>
                ) : null}
                <Text style={{ color: isMe ? '#FFFFFF' : AppColors.onSurface }}>
                  {item.message}
                </Text>
                <Text style={[styles.time, { color: isMe ? 'rgba(255,255,255,0.75)' : AppColors.outline }]}>
                  {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
            );
          }}
        />
      )}

      <View style={styles.inputBar}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Write an update..."
        />
        <TouchableOpacity style={styles.sendBtn} disabled={sending} onPress={send}>
          <Ionicons name="send" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: AppColors.background },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.lg,
    marginBottom: 10,
  },
  bubbleMe: { alignSelf: 'flex-end', backgroundColor: AppColors.primary },
  bubbleOther: {
    alignSelf: 'flex-start',
    backgroundColor: AppColors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: 'rgba(192,201,187,0.4)',
  },
  sender: { fontSize: 11, fontWeight: '700', color: AppColors.primary, marginBottom: 3 },
  time: { fontSize: 10, marginTop: 4 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: AppColors.surfaceContainerLowest,
    borderTopWidth: 1,
    borderTopColor: AppColors.outlineVariant,
  },
  input: {
    flex: 1,
    backgroundColor: AppColors.surface,
    borderWidth: 1,
    borderColor: AppColors.outlineVariant,
    borderRadius: Radius.full,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: AppColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
