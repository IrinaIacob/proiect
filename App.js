// App.js
// Single-file Expo React Native app for Attendance assignment.
// This app uses Firebase Authentication (email/password) and Firestore for data.
// You must enable Email/Password Auth in your Firebase console and create a Firestore database.

import React, { useEffect, useState } from 'react';
import { 
  StyleSheet, Text, View, TextInput, TouchableOpacity, FlatList, Alert, ScrollView 
} from 'react-native';
import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth';
import { getFirestore, collection, addDoc, doc, setDoc, getDoc, getDocs, query, where, onSnapshot, orderBy, serverTimestamp, updateDoc } from 'firebase/firestore';

// ---------------------
// === FIREBASE CONFIG
// ---------------------
// Replace the following config with your Firebase project's config.
// Get this from: Firebase Console > Project Settings > Your apps > Web app
const firebaseConfig = {
  apiKey: "YOUR_API_KEY_HERE",
  authDomain: "YOUR_AUTH_DOMAIN_HERE",
  projectId: "YOUR_PROJECT_ID_HERE",
  storageBucket: "YOUR_STORAGE_BUCKET_HERE",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID_HERE",
  appId: "YOUR_APP_ID_HERE"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ---------------------
// === Helper functions for Firestore operations
// ---------------------

async function createUserRecord(uid, name, email, role) {
  const uref = doc(db, 'users', uid);
  await setDoc(uref, { name, email, role, createdAt: serverTimestamp() });
}

async function createClass({ title, description, scheduledAt, teacherId }) {
  const classesCol = collection(db, 'classes');
  const docRef = await addDoc(classesCol, {
    title,
    description,
    scheduledAt,
    teacherId,
    createdAt: serverTimestamp()
  });
  return docRef.id;
}

async function enrollStudent(classId, studentId) {
  const enrollId = `${classId}_${studentId}`;
  const enrollRef = doc(db, 'enrollments', enrollId);
  const snapshot = await getDoc(enrollRef);
  if (snapshot.exists()) throw new Error('Already enrolled');
  await setDoc(enrollRef, { classId, studentId, enrolledAt: serverTimestamp() });
  return enrollId;
}

async function startSession(classId, teacherId) {
  const sessionsCol = collection(db, 'sessions');
  const docRef = await addDoc(sessionsCol, {
    classId,
    teacherId,
    startAt: serverTimestamp(),
    status: 'open'
  });
  return docRef.id;
}

async function setAttendance(sessionId, studentId, present) {
  const attId = `${sessionId}_${studentId}`;
  const attRef = doc(db, 'sessions', sessionId, 'attendance', attId);
  await setDoc(attRef, { studentId, present, markedAt: serverTimestamp() });
  return attId;
}

async function closeSession(sessionId) {
  const sRef = doc(db, 'sessions', sessionId);
  await updateDoc(sRef, { status: 'closed', closedAt: serverTimestamp() });
}

// ---------------------
// === App UI
// ---------------------

export default function App() {
  const [user, setUser] = useState(null); // { uid, email, name, role }
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // For sign up
  const [name, setName] = useState('');
  const [role, setRole] = useState('student'); // 'teacher' or 'student'

  // Shared UI state
  const [classes, setClasses] = useState([]); // list of classes from Firestore
  const [enrollments, setEnrollments] = useState([]); // all enrollments (or snapshot)
  const [sessions, setSessions] = useState([]); // sessions snapshot

  // Teacher-specific state
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newScheduledAt, setNewScheduledAt] = useState(''); // simple string for demo

  // Local UI navigation
  const [screen, setScreen] = useState('auth'); // auth / studentHome / teacherHome / classDetails / session
  const [selectedClass, setSelectedClass] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [attendanceMap, setAttendanceMap] = useState({}); // { studentId: true/false }

  // load classes realtime
  useEffect(() => {
    const q = query(collection(db, 'classes'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, snapshot => {
      const arr = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setClasses(arr);
    });
    return () => unsub();
  }, []);

  // load enrollments realtime
  useEffect(() => {
    const q = query(collection(db, 'enrollments'));
    const unsub = onSnapshot(q, snapshot => {
      setEnrollments(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, []);

  // load sessions realtime
  useEffect(() => {
    const q = query(collection(db, 'sessions'), orderBy('startAt', 'desc'));
    const unsub = onSnapshot(q, snapshot => {
      setSessions(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, []);

  // Simple onAuthChange monitor (keeps user state in sync if you sign in via other clients too)
  useEffect(() => {
    const unsub = auth.onAuthStateChanged(async firebaseUser => {
      if (!firebaseUser) {
        setUser(null);
        setScreen('auth');
        return;
      }
      // look up user record
      const udoc = await getDoc(doc(db, 'users', firebaseUser.uid));
      const udata = udoc.exists() ? udoc.data() : { name: firebaseUser.displayName || '', email: firebaseUser.email, role: 'student' };
      setUser({ uid: firebaseUser.uid, email: firebaseUser.email, name: udata.name || '', role: udata.role || 'student' });
      setScreen(udata.role === 'teacher' ? 'teacherHome' : 'studentHome');
    });
    return () => unsub();
  }, []);

  // Utility helpers
  function showError(e) {
    const message = e?.message || String(e);
    Alert.alert('Error', message);
  }

  // Auth flows
  async function handleSignUp() {
    if (!email || !password || !name) return Alert.alert('Missing fields', 'Please provide name, email and password.');
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const firebaseUser = cred.user;
      // save profile displayName
      await updateProfile(firebaseUser, { displayName: name });
      await createUserRecord(firebaseUser.uid, name, email, role);
      // then state will be updated by onAuthStateChanged
    } catch (e) {
      showError(e);
    }
  }

  async function handleSignIn() {
    if (!email || !password) return Alert.alert('Missing fields', 'Please provide email and password.');
    try {
      await signInWithEmailAndPassword(auth, email, password);
      // onAuthStateChanged will update user state
    } catch (e) {
      showError(e);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    setUser(null);
    setScreen('auth');
  }

  // Teacher: create a class
  async function handleCreateClass() {
    if (!newTitle || !newScheduledAt) return Alert.alert('Missing fields', 'Provide title and scheduled date/time (string).');
    try {
      const classId = await createClass({
        title: newTitle,
        description: newDesc || '',
        scheduledAt: newScheduledAt,
        teacherId: user.uid
      });
      setNewTitle('');
      setNewDesc('');
      setNewScheduledAt('');
      Alert.alert('Class created', `Class ID: ${classId}`);
    } catch (e) {
      showError(e);
    }
  }

  // Student: enroll
  async function handleEnroll(classId) {
    try {
      await enrollStudent(classId, user.uid);
      Alert.alert('Enrolled', 'You are now enrolled in the class.');
    } catch (e) {
      showError(e);
    }
  }

  // Teacher: view enrollments for a class
  function getEnrolledStudentsForClass(classId) {
    const rows = enrollments.filter(e => e.classId === classId);
    return rows;
  }

  // Teacher: start a session
  async function handleStartSession(classId) {
    try {
      const sid = await startSession(classId, user.uid);
      Alert.alert('Session started', `Session ID: ${sid}`);
      // navigate to session view
      setActiveSession(sid);
      setScreen('session');
    } catch (e) {
      showError(e);
    }
  }

  // Teacher: fetch attendance for a session (realtime listener)
  useEffect(() => {
    if (!activeSession) return;
    const attCol = collection(db, 'sessions', activeSession, 'attendance');
    const unsub = onSnapshot(attCol, snap => {
      const map = {};
      snap.docs.forEach(d => {
        const data = d.data();
        map[data.studentId] = data.present;
      });
      setAttendanceMap(map);
    });
    return () => unsub();
  }, [activeSession]);

  // Teacher: toggle attendance for a student
  async function handleToggleAttendance(studentId, current) {
    if (!activeSession) return Alert.alert('No active session', 'Start a session first.');
    try {
      await setAttendance(activeSession, studentId, !current);
    } catch (e) {
      showError(e);
    }
  }

  // Student: join nearest open session for a class (simple approach: find open session and mark attendance true)
  async function handleStudentJoin(classId) {
    try {
      // find an open session for this class
      const q = query(collection(db, 'sessions'), where('classId', '==', classId));
      const snap = await getDocs(q);
      const openSessionDoc = snap.docs.find(d => d.data().status === 'open');
      if (!openSessionDoc) return Alert.alert('No open session', 'Teacher has not started the class yet.');
      const sid = openSessionDoc.id;
      await setAttendance(sid, user.uid, true);
      Alert.alert('Joined', 'Your attendance was recorded (pending teacher view).');
    } catch (e) {
      showError(e);
    }
  }

  // Teacher: view attendance report across sessions for a class
  async function fetchClassAttendanceReport(classId) {
    try {
      const sessionsQ = query(collection(db, 'sessions'), where('classId', '==', classId));
      const sessionsSnap = await getDocs(sessionsQ);
      const report = [];
      for (const s of sessionsSnap.docs) {
        const attSnap = await getDocs(collection(db, 'sessions', s.id, 'attendance'));
        report.push({
          sessionId: s.id,
          session: s.data(),
          attendance: attSnap.docs.map(d => d.data())
        });
      }
      // show a simple alert listing counts for demo
      const lines = report.map(r => `Session ${r.sessionId}: ${r.attendance.filter(a => a.present).length} present of ${r.attendance.length}`).join('\n');
      Alert.alert('Attendance Report', lines || 'No sessions yet.');
    } catch (e) {
      showError(e);
    }
  }

  // Student helper: check if already enrolled in a class
  function isEnrolled(classId) {
    return enrollments.some(e => e.classId === classId && e.studentId === user.uid);
  }

  // UI Components
  function AuthScreen() {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Attendance App</Text>

        <Text style={styles.label}>Name (for sign up)</Text>
        <TextInput style={styles.input} placeholder="Full name" value={name} onChangeText={setName} />

        <Text style={styles.label}>Role</Text>
        <View style={{ flexDirection: 'row', marginBottom: 8 }}>
          <TouchableOpacity style={[styles.roleBtn, role === 'student' && styles.roleBtnActive]} onPress={() => setRole('student')}>
            <Text style={styles.roleBtnText}>Student</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.roleBtn, role === 'teacher' && styles.roleBtnActive]} onPress={() => setRole('teacher')}>
            <Text style={styles.roleBtnText}>Teacher</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Email</Text>
        <TextInput style={styles.input} placeholder="email@example.com" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />

        <Text style={styles.label}>Password</Text>
        <TextInput style={styles.input} placeholder="password" value={password} onChangeText={setPassword} secureTextEntry />

        <View style={{ flexDirection: 'row', marginTop: 12 }}>
          <TouchableOpacity style={styles.button} onPress={handleSignUp}>
            <Text style={styles.buttonText}>Sign Up</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.button, { marginLeft: 10 }]} onPress={handleSignIn}>
            <Text style={styles.buttonText}>Sign In</Text>
          </TouchableOpacity>
        </View>

        <Text style={{ marginTop: 20, color: '#666' }}>
          Tip: create a teacher account and a student account to test flows.
        </Text>
      </ScrollView>
    );
  }

  function TeacherHome() {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Teacher Home — {user?.name}</Text>
        <TouchableOpacity style={[styles.button, { alignSelf: 'flex-end' }]} onPress={handleSignOut}>
          <Text style={styles.buttonText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Create Class</Text>
        <TextInput style={styles.input} placeholder="Title" value={newTitle} onChangeText={setNewTitle} />
        <TextInput style={styles.input} placeholder="Description" value={newDesc} onChangeText={setNewDesc} />
        <TextInput style={styles.input} placeholder="Scheduled at (e.g., 2024-01-15 10:00 AM)" value={newScheduledAt} onChangeText={setNewScheduledAt} />
        <TouchableOpacity style={styles.button} onPress={handleCreateClass}>
          <Text style={styles.buttonText}>Add Class</Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Your Classes</Text>
        <FlatList
          data={classes.filter(c => c.teacherId === user.uid)}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={{ fontWeight: 'bold' }}>{item.title}</Text>
              <Text>{item.description}</Text>
              <Text style={{ color: '#555' }}>Scheduled: {String(item.scheduledAt)}</Text>
              <View style={{ flexDirection: 'row', marginTop: 8 }}>
                <TouchableOpacity style={styles.smallButton} onPress={() => { setSelectedClass(item); setScreen('classDetails'); }}>
                  <Text>View Enrollments</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.smallButton, { marginLeft: 8 }]} onPress={() => handleStartSession(item.id)}>
                  <Text>Start Session</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.smallButton, { marginLeft: 8 }]} onPress={() => fetchClassAttendanceReport(item.id)}>
                  <Text>Attendance Report</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          ListEmptyComponent={<Text style={{ color: '#666' }}>No classes yet.</Text>}
        />
      </View>
    );
  }

  function ClassDetailsScreen() {
    const enrolled = getEnrolledStudentsForClass(selectedClass?.id || '');
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Class Details</Text>
        <TouchableOpacity style={[styles.button, { alignSelf: 'flex-end' }]} onPress={() => setScreen('teacherHome')}>
          <Text style={styles.buttonText}>Back</Text>
        </TouchableOpacity>
        {selectedClass && (
          <View style={{ width: '100%', marginTop: 10 }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold' }}>{selectedClass.title}</Text>
            <Text>{selectedClass.description}</Text>
            <Text style={{ color: '#555' }}>Scheduled: {String(selectedClass.scheduledAt)}</Text>

            <Text style={[styles.sectionTitle, { marginTop: 12 }]}>Enrollments</Text>
            {enrolled.length === 0 ? <Text style={{ color: '#666' }}>No students enrolled yet.</Text> :
            enrolled.map(e => <EnrollmentRow key={e.id} enroll={e} />)}
          </View>
        )}
      </View>
    );
  }

  function EnrollmentRow({ enroll }) {
    // fetch user info
    const [u, setU] = useState(null);
    useEffect(() => {
      let mounted = true;
      async function load() {
        const ud = await getDoc(doc(db, 'users', enroll.studentId));
        if (mounted) setU(ud.exists() ? ud.data() : { name: 'Unknown', email: ''});
      }
      load();
      return () => mounted = false;
    }, []);
    return (
      <View style={styles.row}>
        <Text>{u ? u.name : '...'}</Text>
        <Text>{u ? u.email : ''}</Text>
      </View>
    );
  }

  function SessionScreen() {
    // For teacher: show enrolled students and toggles for attendance for the activeSession.
    const [sessionDoc, setSessionDoc] = useState(null);
    const [enrolledStudents, setEnrolledStudents] = useState([]); // array of user docs

    useEffect(() => {
      if (!activeSession) return;
      // load session doc
      async function load() {
        const sRef = await getDoc(doc(db, 'sessions', activeSession));
        if (sRef.exists()) {
          setSessionDoc({ id: sRef.id, ...sRef.data() });
          // load enrollments for its class
          const classId = sRef.data().classId;
          const enrollRows = enrollments.filter(e => e.classId === classId);
          // fetch user records for each enrollment
          const usersData = [];
          for (const er of enrollRows) {
            const ud = await getDoc(doc(db, 'users', er.studentId));
            usersData.push({ id: er.studentId, ...(ud.exists() ? ud.data() : {}) });
          }
          setEnrolledStudents(usersData);
        }
      }
      load();
    }, [activeSession, enrollments]);

    return (
      <View style={styles.container}>
        <Text style={styles.title}>Session — {sessionDoc ? sessionDoc.id : '...'}</Text>
        <TouchableOpacity style={[styles.button, { alignSelf: 'flex-end' }]} onPress={() => { setActiveSession(null); setScreen('teacherHome'); }}>
          <Text style={styles.buttonText}>Close</Text>
        </TouchableOpacity>

        <Text style={[styles.sectionTitle, { marginTop: 12 }]}>Enrolled Students</Text>
        <Text style={{ color: '#666' }}>Tap to toggle Present / Absent</Text>
        <FlatList
          data={enrolledStudents}
          keyExtractor={i => i.id}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={{ flex: 1 }}>{item.name || item.email || item.id}</Text>
              <TouchableOpacity style={styles.smallButton} onPress={() => handleToggleAttendance(item.id, !!attendanceMap[item.id])}>
                <Text>{attendanceMap[item.id] ? 'Present' : 'Absent'}</Text>
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={<Text style={{ color: '#666' }}>No enrolled students yet.</Text>}
        />
      </View>
    );
  }

  function StudentHome() {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Student Home — {user?.name}</Text>
        <TouchableOpacity style={[styles.button, { alignSelf: 'flex-end' }]} onPress={handleSignOut}>
          <Text style={styles.buttonText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>Available Classes</Text>
        <FlatList
          data={classes}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={{ fontWeight: 'bold' }}>{item.title}</Text>
              <Text>{item.description}</Text>
              <Text style={{ color: '#555' }}>Scheduled: {String(item.scheduledAt)}</Text>
              <View style={{ flexDirection: 'row', marginTop: 8 }}>
                {!isEnrolled(item.id) ? (
                  <TouchableOpacity style={styles.smallButton} onPress={() => handleEnroll(item.id)}>
                    <Text>Enroll</Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={{ alignSelf: 'center', color: '#2a9d8f' }}>Enrolled</Text>
                )}
                <TouchableOpacity style={[styles.smallButton, { marginLeft: 8 }]} onPress={() => handleStudentJoin(item.id)}>
                  <Text>Join (if session open)</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          ListEmptyComponent={<Text style={{ color: '#666' }}>No classes available.</Text>}
        />
      </View>
    );
  }

  // Deciding which screen to render
  if (!user) {
    return <AuthScreen />;
  }

  if (screen === 'teacherHome' && user.role === 'teacher') return <TeacherHome />;
  if (screen === 'classDetails' && user.role === 'teacher') return <ClassDetailsScreen />;
  if (screen === 'session' && user.role === 'teacher') return <SessionScreen />;
  if (screen === 'studentHome' && user.role === 'student') return <StudentHome />;

  // fallback
  return (
    <View style={styles.container}>
      <Text>Unknown screen or role. User: {JSON.stringify(user)}</Text>
      <TouchableOpacity style={styles.button} onPress={handleSignOut}><Text style={styles.buttonText}>Sign Out</Text></TouchableOpacity>
    </View>
  );
}

// ---------------------
// === Styles
// ---------------------
const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 48,
    paddingHorizontal: 16,
    backgroundColor: '#fff'
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 10
  },
  label: {
    fontSize: 14,
    marginTop: 8
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    padding: 10,
    borderRadius: 8,
    marginTop: 6
  },
  button: {
    backgroundColor: '#264653',
    padding: 12,
    borderRadius: 8
  },
  buttonText: { color: 'white', fontWeight: '600', textAlign: 'center' },
  smallButton: {
    borderWidth: 1,
    borderColor: '#aaa',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6
  },
  card: {
    borderWidth: 1,
    borderColor: '#eee',
    padding: 12,
    borderRadius: 8,
    marginBottom: 10
  },
  sectionTitle: {
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6
  },
  roleBtn: {
    padding: 8,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6
  },
  roleBtnActive: {
    backgroundColor: '#e9c46a',
    borderColor: '#e9c46a'
  },
  roleBtnText: { marginHorizontal: 8 },
  row: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderColor: '#eee',
    alignItems: 'center'
  }
});
