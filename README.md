# Attendance App

A mobile application built with Expo/React Native for managing class attendance. The app supports both teacher and student roles with different functionalities for each.

## Features

### Teacher Features
- ✅ **Add Class**: Create new classes with title, description, and scheduled date/time
- ✅ **Start Class**: Initiate a class session at the scheduled time
- ✅ **Confirm Student Enrollment**: View which students are enrolled in their classes
- ✅ **Confirm Attendance**: Mark students as present or absent during class sessions
- ✅ **View Attendance Report**: Access attendance records and statistics for their classes

### Student Features
- ✅ **View Classes**: See a list of all available classes
- ✅ **Enroll in Class**: Enroll in classes (one-time enrollment per class)
- ✅ **Attend Class**: Join active class sessions to mark attendance

## Prerequisites

Before running this app, make sure you have:

1. **Node.js** installed (v14 or higher)
2. **npm** or **yarn** package manager
3. **Expo CLI** installed globally:
   ```bash
   npm install -g expo-cli
   ```
4. **Expo Go** app installed on your mobile device (iOS or Android) for testing
5. **Firebase Project** set up with:
   - Authentication enabled (Email/Password method)
   - Firestore Database created

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Firebase

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or select an existing one
3. Enable **Authentication**:
   - Go to Authentication > Sign-in method
   - Enable "Email/Password" provider
4. Create **Firestore Database**:
   - Go to Firestore Database
   - Click "Create database"
   - Start in test mode (or set up security rules as needed)
5. Get your Firebase configuration:
   - Go to Project Settings > Your apps
   - Click on the Web app icon (</>) to add a web app
   - Copy the Firebase configuration object

### 3. Add Firebase Configuration

Open `App.js` and replace the Firebase config object (lines 28-33) with your actual Firebase configuration:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY_HERE",
  authDomain: "YOUR_AUTH_DOMAIN_HERE",
  projectId: "YOUR_PROJECT_ID_HERE",
  storageBucket: "YOUR_STORAGE_BUCKET_HERE",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID_HERE",
  appId: "YOUR_APP_ID_HERE"
};
```

### 4. Run the App

```bash
npm start
```

Or use Expo CLI:

```bash
expo start
```

This will:
- Start the Expo development server
- Display a QR code in your terminal
- Open the Expo DevTools in your browser

### 5. Test on Your Device

- **iOS**: Open the Camera app and scan the QR code, or use the Expo Go app
- **Android**: Open the Expo Go app and scan the QR code, or use the "Scan QR code" option

## Project Structure

```
.
├── App.js              # Main application file (single-file architecture)
├── package.json        # Dependencies and scripts
├── app.json           # Expo configuration
├── babel.config.js    # Babel configuration
├── .gitignore         # Git ignore file
└── README.md          # This file
```

## Usage

### For Teachers

1. **Sign Up/In**: Create an account or sign in with role set to "Teacher"
2. **Create Class**: Fill in class details (title, description, scheduled time) and click "Add Class"
3. **View Enrollments**: Click "View Enrollments" on any class to see enrolled students
4. **Start Session**: Click "Start Session" to begin a class session
5. **Mark Attendance**: In the session view, tap on student names to toggle between Present/Absent
6. **View Reports**: Click "Attendance Report" to see attendance statistics for a class

### For Students

1. **Sign Up/In**: Create an account or sign in with role set to "Student"
2. **View Classes**: Browse all available classes
3. **Enroll**: Click "Enroll" on any class you want to join (can only enroll once per class)
4. **Attend**: When a teacher starts a session, click "Join (if session open)" to mark your attendance

## Technologies Used

- **React Native**: Mobile app framework
- **Expo**: Development platform and toolchain
- **Firebase Authentication**: User authentication
- **Cloud Firestore**: Real-time database for classes, enrollments, sessions, and attendance

## Notes

- This app uses a single-file architecture for simplicity and easy grading
- All data is stored in Firebase Firestore
- Real-time updates are implemented using Firestore listeners
- The app requires an active internet connection to function

## Troubleshooting

### Common Issues

1. **"Cannot use import statement outside a module"**
   - Make sure you're running the app with `expo start` or `npm start`, not `node App.js`
   - Ensure you have all dependencies installed (`npm install`)

2. **Firebase connection errors**
   - Verify your Firebase configuration is correct
   - Check that Authentication and Firestore are enabled in Firebase Console
   - Ensure your device has internet connectivity

3. **Expo Go app not connecting**
   - Make sure your phone and computer are on the same Wi-Fi network
   - Try using the tunnel option: `expo start --tunnel`

## License

This project is created for educational purposes as part of an assignment.

