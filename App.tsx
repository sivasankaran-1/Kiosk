import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  NativeModules,
  Alert,
  StatusBar,
  Dimensions,
  ActivityIndicator,
  ScrollView,
  Platform,
} from 'react-native';

const { KioskModule } = NativeModules;

const { width } = Dimensions.get('window');
const ADMIN_PIN = '1234';

export default function App() {
  const [isKioskActive, setIsKioskActive] = useState(false);
  const [isDeviceOwner, setIsDeviceOwner] = useState(false);
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [enteredPin, setEnteredPin] = useState('');
  const [currentTime, setCurrentTime] = useState('');
  const [currentDate, setCurrentDate] = useState('');
  const [systemLogs, setSystemLogs] = useState<string[]>([]);

  // Update clock
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setCurrentTime(
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
      );
      setCurrentDate(
        now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })
      );
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Poll kiosk and device owner status
  useEffect(() => {
    const checkStatus = async () => {
      if (!KioskModule) {
        logMessage('KioskModule is not available. Make sure native modules are linked correctly.');
        return;
      }
      try {
        const kioskActive = await KioskModule.isKioskActive();
        const deviceOwner = await KioskModule.isDeviceOwner();
        setIsKioskActive(kioskActive);
        setIsDeviceOwner(deviceOwner);
      } catch (error: any) {
        logMessage('Error checking status: ' + error.message);
      }
    };

    checkStatus();
    const interval = setInterval(checkStatus, 2000);
    return () => clearInterval(interval);
  }, []);

  const logMessage = (msg: string) => {
    const time = new Date().toLocaleTimeString([], { hour12: false });
    setSystemLogs((prev) => [`[${time}] ${msg}`, ...prev.slice(0, 19)]);
  };

  const handleStartKiosk = async () => {
    if (!KioskModule) return;
    try {
      logMessage('Requesting Kiosk Mode...');
      const success = await KioskModule.startKioskMode();
      if (success) {
        setIsKioskActive(true);
        logMessage('Kiosk Mode enabled successfully.');
      }
    } catch (error: any) {
      logMessage('Failed to start Kiosk Mode: ' + error.message);
      Alert.alert('Error', 'Failed to lock screen: ' + error.message);
    }
  };

  const handleStopKiosk = async () => {
    if (!KioskModule) return;
    try {
      logMessage('Requesting exit from Kiosk Mode...');
      const success = await KioskModule.stopKioskMode();
      if (success) {
        setIsKioskActive(false);
        setIsAdminMode(false);
        logMessage('Kiosk Mode stopped.');
      }
    } catch (error: any) {
      logMessage('Failed to stop Kiosk Mode: ' + error.message);
      Alert.alert('Error', 'Failed to unlock screen: ' + error.message);
    }
  };

  const handleKeyPress = (char: string) => {
    if (enteredPin.length >= 4) return;
    const newPin = enteredPin + char;
    setEnteredPin(newPin);

    if (newPin === ADMIN_PIN) {
      setTimeout(() => {
        setIsAdminMode(true);
        setShowPinModal(false);
        setEnteredPin('');
        logMessage('Admin Access Granted.');
      }, 300);
    } else if (newPin.length === 4) {
      // Incorrect PIN
      setTimeout(() => {
        Alert.alert('Access Denied', 'Incorrect Admin PIN. Please try again.');
        setEnteredPin('');
        logMessage('Admin Access Denied: Incorrect PIN.');
      }, 300);
    }
  };

  const handleBackSpace = () => {
    setEnteredPin(enteredPin.slice(0, -1));
  };

  const openAdminPanel = () => {
    if (isAdminMode) {
      setIsAdminMode(false);
      logMessage('Exited Admin Mode.');
    } else {
      setShowPinModal(true);
      setEnteredPin('');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>KIOSK</Text>
          <Text style={styles.headerSub}>Dedicated Device Console</Text>
        </View>
        <TouchableOpacity style={[styles.adminBtn, isAdminMode && styles.adminBtnActive]} onPress={openAdminPanel}>
          <Text style={styles.adminBtnText}>{isAdminMode ? 'Lock Console' : 'Admin Panel'}</Text>
        </TouchableOpacity>
      </View>

      {/* Main Content Area */}
      {!isAdminMode && !showPinModal ? (
        // USER MODE (Locked Dashboard View)
        <View style={styles.content}>
          {/* Time & Date Display */}
          <View style={styles.clockContainer}>
            <Text style={styles.timeText}>{currentTime || '00:00:00'}</Text>
            <Text style={styles.dateText}>{currentDate || 'Loading date...'}</Text>
          </View>

          {/* Device Lock Status Widget */}
          <View style={[styles.statusCard, isKioskActive ? styles.cardLocked : styles.cardUnlocked]}>
            <View style={styles.iconContainer}>
              <View style={[styles.lockIconOuter, isKioskActive ? styles.iconLocked : styles.iconUnlocked]}>
                <View style={[styles.lockShackle, isKioskActive ? styles.shackleClosed : styles.shackleOpen]} />
                <View style={styles.lockBody} />
              </View>
            </View>
            <Text style={styles.statusTitle}>
              {isKioskActive ? 'DEVICE LOCKED TO KIOSK' : 'DEVICE UNLOCKED'}
            </Text>
            <Text style={styles.statusSub}>
              {isKioskActive
                ? 'System navigation bars are disabled. This application is pinned.'
                : 'Device is running in kiosk preparation mode. Press Admin Panel to configure.'}
            </Text>
          </View>

          {/* Mini Info Strip */}
          <View style={styles.infoStrip}>
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>DEVICE OWNER</Text>
              <Text style={[styles.infoValue, isDeviceOwner ? styles.textSuccess : styles.textDanger]}>
                {isDeviceOwner ? 'PROVISIONED' : 'UNPROVISIONED'}
              </Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.infoCol}>
              <Text style={styles.infoLabel}>SECURITY STATE</Text>
              <Text style={[styles.infoValue, isKioskActive ? styles.textSuccess : styles.textWarning]}>
                {isKioskActive ? 'SECURED' : 'OPEN'}
              </Text>
            </View>
          </View>

          {/* Simple branding or instructions for users */}
          <View style={styles.footerBranding}>
            <ActivityIndicator color="#6366f1" size="small" style={styles.footerLoader} />
            <Text style={styles.footerText}>Kiosk mode active. Awaiting input commands...</Text>
          </View>
        </View>
      ) : isAdminMode ? (
        // ADMIN MANAGEMENT PANEL
        <ScrollView style={styles.content} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionTitle}>Administrator Controls</Text>

          <View style={styles.adminCard}>
            <Text style={styles.adminCardHeader}>Dedicated Lock Tasks</Text>
            <Text style={styles.adminCardDescription}>
              Authorized lock task mode prevents the user from exiting using the home/back buttons, swiping down notification panel, or accessing settings.
            </Text>

            <View style={styles.btnRow}>
              <TouchableOpacity
                style={[styles.actionBtn, styles.btnLock, isKioskActive && styles.btnDisabled]}
                onPress={handleStartKiosk}
                disabled={isKioskActive}
              >
                <Text style={styles.btnText}>Start Kiosk Mode</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, styles.btnUnlock, !isKioskActive && styles.btnDisabled]}
                onPress={handleStopKiosk}
                disabled={!isKioskActive}
              >
                <Text style={styles.btnText}>Exit Kiosk Mode</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Device Info & Provisioning Steps */}
          <View style={styles.adminCard}>
            <Text style={styles.adminCardHeader}>Device Status & Diagnostics</Text>
            <View style={styles.diagRow}>
              <Text style={styles.diagLabel}>Device Owner State</Text>
              <Text style={[styles.diagValue, isDeviceOwner ? styles.textSuccess : styles.textDanger]}>
                {isDeviceOwner ? 'ACTIVE' : 'INACTIVE'}
              </Text>
            </View>
            <View style={styles.diagRow}>
              <Text style={styles.diagLabel}>Lock Task Active</Text>
              <Text style={[styles.diagValue, isKioskActive ? styles.textSuccess : styles.textDanger]}>
                {isKioskActive ? 'YES' : 'NO'}
              </Text>
            </View>

            {!isDeviceOwner && (
              <View style={styles.alertBox}>
                <Text style={styles.alertBoxTitle}>⚠️ Device Owner Not Provisioned</Text>
                <Text style={styles.alertBoxText}>
                  Without Device Owner status, Android will trigger Screen Pinning instead of a fully restricted Kiosk. To set this app as Device Owner, connect the device to your computer and run:
                </Text>
                <Text style={styles.codeText}>
                  adb shell dpm set-device-owner com.kiosk/com.kiosk.MyDeviceAdminReceiver
                </Text>
              </View>
            )}
          </View>

          {/* System logs */}
          <View style={styles.adminCard}>
            <Text style={styles.adminCardHeader}>System Event Logs</Text>
            <View style={styles.logsBox}>
              {systemLogs.length === 0 ? (
                <Text style={styles.logLine}>No system events logged.</Text>
              ) : (
                systemLogs.map((log, index) => (
                  <Text key={index} style={styles.logLine}>{log}</Text>
                ))
              )}
            </View>
          </View>
        </ScrollView>
      ) : (
        // ADMIN PIN ENTRY DIALER
        <View style={styles.pinContainer}>
          <Text style={styles.pinTitle}>Enter Admin Passcode</Text>
          <Text style={styles.pinSubtitle}>Access console configuration settings</Text>

          {/* PIN Indicators */}
          <View style={styles.dotsRow}>
            {[0, 1, 2, 3].map((index) => (
              <View
                key={index}
                style={[
                  styles.dot,
                  enteredPin.length > index ? styles.dotFilled : styles.dotEmpty
                ]}
              />
            ))}
          </View>

          {/* Dialer Keypad */}
          <View style={styles.keypad}>
            <View style={styles.keypadRow}>
              {['1', '2', '3'].map((char) => (
                <TouchableOpacity key={char} style={styles.keyBtn} onPress={() => handleKeyPress(char)}>
                  <Text style={styles.keyBtnText}>{char}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.keypadRow}>
              {['4', '5', '6'].map((char) => (
                <TouchableOpacity key={char} style={styles.keyBtn} onPress={() => handleKeyPress(char)}>
                  <Text style={styles.keyBtnText}>{char}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.keypadRow}>
              {['7', '8', '9'].map((char) => (
                <TouchableOpacity key={char} style={styles.keyBtn} onPress={() => handleKeyPress(char)}>
                  <Text style={styles.keyBtnText}>{char}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.keypadRow}>
              <TouchableOpacity style={styles.keyBtn} onPress={() => setShowPinModal(false)}>
                <Text style={[styles.keyBtnText, styles.actionKeyText]}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.keyBtn} onPress={() => handleKeyPress('0')}>
                <Text style={styles.keyBtnText}>0</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.keyBtn} onPress={handleBackSpace}>
                <Text style={[styles.keyBtnText, styles.actionKeyText]}>⌫</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#f8fafc',
    letterSpacing: 2,
  },
  headerSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    letterSpacing: 0.5,
  },
  adminBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
  },
  adminBtnActive: {
    backgroundColor: '#ef4444',
    borderColor: '#ef4444',
  },
  adminBtnText: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  clockContainer: {
    alignItems: 'center',
    marginVertical: 40,
  },
  timeText: {
    fontSize: 54,
    fontWeight: '200',
    color: '#f8fafc',
    letterSpacing: 1,
  },
  dateText: {
    fontSize: 16,
    color: '#6366f1',
    fontWeight: '500',
    marginTop: 8,
    letterSpacing: 0.5,
  },
  statusCard: {
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
    marginBottom: 32,
  },
  cardLocked: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  cardUnlocked: {
    backgroundColor: 'rgba(249, 115, 22, 0.08)',
    borderColor: 'rgba(249, 115, 22, 0.25)',
  },
  iconContainer: {
    marginBottom: 20,
  },
  lockIconOuter: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLocked: {
    backgroundColor: '#10b981',
  },
  iconUnlocked: {
    backgroundColor: '#f97316',
  },
  lockShackle: {
    width: 24,
    height: 20,
    borderWidth: 4,
    borderColor: '#ffffff',
    borderBottomWidth: 0,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    position: 'absolute',
    top: 10,
  },
  shackleClosed: {
    transform: [{ translateY: 4 }],
  },
  shackleOpen: {
    transform: [{ translateY: -2 }, { rotate: '25deg' }, { translateX: 4 }],
  },
  lockBody: {
    width: 32,
    height: 24,
    backgroundColor: '#ffffff',
    borderRadius: 6,
    position: 'absolute',
    bottom: 12,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc',
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  statusSub: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 22,
  },
  infoStrip: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    borderRadius: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  infoCol: {
    flex: 1,
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  divider: {
    width: 1,
    height: '100%',
    backgroundColor: '#334155',
  },
  textSuccess: {
    color: '#10b981',
  },
  textDanger: {
    color: '#ef4444',
  },
  textWarning: {
    color: '#f59e0b',
  },
  footerBranding: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: 24,
  },
  footerLoader: {
    marginBottom: 8,
  },
  footerText: {
    color: '#475569',
    fontSize: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#f8fafc',
    marginTop: 24,
    marginBottom: 16,
  },
  adminCard: {
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 20,
  },
  adminCardHeader: {
    fontSize: 16,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 8,
  },
  adminCardDescription: {
    fontSize: 13,
    color: '#94a3b8',
    lineHeight: 18,
    marginBottom: 20,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnLock: {
    backgroundColor: '#6366f1',
  },
  btnUnlock: {
    backgroundColor: '#ef4444',
  },
  btnDisabled: {
    opacity: 0.4,
  },
  btnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  diagRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  diagLabel: {
    color: '#94a3b8',
    fontSize: 14,
  },
  diagValue: {
    fontWeight: '600',
    fontSize: 14,
  },
  alertBox: {
    marginTop: 16,
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  alertBoxTitle: {
    color: '#ef4444',
    fontWeight: '700',
    fontSize: 14,
    marginBottom: 6,
  },
  alertBoxText: {
    color: '#cbd5e1',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },
  codeText: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: '#f43f5e',
    backgroundColor: '#0f172a',
    padding: 10,
    borderRadius: 6,
    fontSize: 11,
    borderWidth: 1,
    borderColor: '#334155',
  },
  logsBox: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 16,
    height: 180,
    borderWidth: 1,
    borderColor: '#334155',
  },
  logLine: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: '#10b981',
    fontSize: 11,
    marginBottom: 6,
    lineHeight: 16,
  },
  pinContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  pinTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 8,
  },
  pinSubtitle: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 32,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 20,
    marginBottom: 48,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
  },
  dotEmpty: {
    borderColor: '#334155',
    backgroundColor: 'transparent',
  },
  dotFilled: {
    borderColor: '#6366f1',
    backgroundColor: '#6366f1',
  },
  keypad: {
    width: width * 0.8,
    gap: 16,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
  },
  keyBtn: {
    flex: 1,
    aspectRatio: 1.5,
    borderRadius: 16,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  keyBtnText: {
    fontSize: 22,
    fontWeight: '600',
    color: '#f8fafc',
  },
  actionKeyText: {
    fontSize: 16,
    color: '#94a3b8',
  },
});
