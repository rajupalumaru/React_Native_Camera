 
import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Text, Alert, ActivityIndicator, Platform, PermissionsAndroid, ToastAndroid, ImageBackground, Dimensions } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission, useCodeScanner, useFrameProcessor } from 'react-native-vision-camera';
import { useFaceDetector, type Face } from 'react-native-vision-camera-face-detector';
import { runOnJS } from 'react-native-reanimated';

const { width: windowWidth, height: windowHeight } = Dimensions.get('window');

export default function QRScanner() {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');
  const [isScanning, setIsScanning] = useState(false);
  const [faces, setFaces] = useState<Face[]>([]);

  useEffect(() => {
    requestCameraPermission();
  }, []);

  // Face detection options
  const faceDetectionOptions = {
    performanceMode: 'fast' as const,
    landmarkMode: 'all' as const,
    classificationMode: 'all' as const,
    contourMode: 'none' as const, // Set to 'none' to allow multiple faces
    minFaceSize: 0.15,
    trackingEnabled: true,
    cameraFacing: 'front' as const,
  };

  // Initialize face detector plugin
  const faceDetector = useFaceDetector(faceDetectionOptions);

  // Face detection frame processor
  const frameProcessor = useFrameProcessor((frame) => {
    'worklet';
    const detectedFaces = faceDetector.detectFaces(frame);
    runOnJS(setFaces)(detectedFaces);
  }, [faceDetector]);

  const codeScanner = useCodeScanner({
    codeTypes: ['qr', 'ean-13'],
    onCodeScanned: async (codes: any[]) => {
      // connectToCharger()
      if (isScanning) return; // prevent multiple scans
       const scannedData = codes.map((code) => code?.value || code?.data).filter(Boolean);
       if (scannedData[0]) {
        setIsScanning(true); // stop scanning
        // sendBootNotification()
        // connectToCharger()
        // await connectToCharger(scannedData[0]);
      }
    },
  });
  const ws = useRef(null);
 
 
  const requestCameraPermission = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Camera Permission',
            message: 'App needs access to your camera to scan QR codes.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        console.warn(err);
        return false;
      }
    } else {
      return true;
    }
  };
 
 
 
 
  if (!device || !hasPermission) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0000ff" />
        <Text style={styles.loadingText}>Loading Camera...</Text>
      </View>
    );
  }
 
  // if (isScanning) {
  //   return (
  //     <ImageBackground
  //     source={imageIndex.connection}
 
  //     resizeMode='contain'
  //     style={styles.loadingContainer}>
 
       
  //     </ImageBackground>
  //   );
  // }
 
 
 
 
 
  return (
    <View style={styles.container}>
      <Camera
        style={StyleSheet.absoluteFillObject}
        device={device}
        isActive={!isScanning}
        codeScanner={codeScanner}
        frameProcessor={frameProcessor}
      />
      
      {/* Face detection overlays */}
      {faces.map((face, index) => {
        const { bounds } = face;
        return (
          <View
            key={index}
            style={[
              styles.faceBox,
              {
                left: bounds.x,
                top: bounds.y,
                width: bounds.width,
                height: bounds.height,
              },
            ]}
          />
        );
      })}
      
      <View style={styles.infoContainer}>
        <Text style={styles.overlayText}>
          {faces.length > 0 
            ? `${faces.length} Face${faces.length > 1 ? 's' : ''} Detected` 
            : 'Point the camera at a face'}
        </Text>
      </View>
    </View>
  );
}
 
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor:'#16975f'
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#000',
  },
  overlayText: {
    color: '#fff',
    fontSize: 16,
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 10,
    borderRadius: 8,
  },
  infoContainer: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
  },
  faceBox: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#00ff00',
    backgroundColor: 'transparent',
    borderRadius: 4,
  },
});