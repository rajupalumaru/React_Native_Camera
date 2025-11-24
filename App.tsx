 
import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { View, StyleSheet, Text, ActivityIndicator, Platform, PermissionsAndroid, Dimensions, TouchableOpacity } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission, useCodeScanner, useFrameProcessor } from 'react-native-vision-camera';
import { useFaceDetector, type Face } from 'react-native-vision-camera-face-detector';
import { runOnJS } from 'react-native-reanimated';

const { width: windowWidth, height: windowHeight } = Dimensions.get('window');

// Alignment frame dimensions (centered rectangle)
const ALIGNMENT_WIDTH = windowWidth * 0.7; // 70% of screen width
const ALIGNMENT_HEIGHT = windowHeight * 0.5; // 50% of screen height
const ALIGNMENT_X = (windowWidth - ALIGNMENT_WIDTH) / 2; // Center horizontally
const ALIGNMENT_Y = (windowHeight - ALIGNMENT_HEIGHT) / 2; // Center vertically

// Throttle face detection updates (every 3 frames = ~100ms at 30fps)
const FACE_UPDATE_THROTTLE_MS = 100;
const VERIFICATION_TIME_MS = 5000;

export default function QRScanner() {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');
  const [faces, setFaces] = useState<Face[]>([]);
  const [result, setResult] = useState<'pending' | 'success' | 'failure'>('pending');
  const [countdown, setCountdown] = useState(5);
  const [isPermissionGranted, setIsPermissionGranted] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  
  const countdownRef = useRef<NodeJS.Timeout | null>(null);
  const resultTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const alignmentAchievedRef = useRef(false);
  const timerStartedRef = useRef(false);
  const lastFaceUpdateRef = useRef(0);
  const faceDetectorRef = useRef<any>(null);
  const isMountedRef = useRef(true);

  // Safe permission check - never load camera without permission
  useEffect(() => {
    const checkPermission = async () => {
      try {
        if (Platform.OS === 'android') {
          const checkResult = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA);
          if (!checkResult) {
            const granted = await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.CAMERA,
              {
                title: 'Camera Permission',
                message: 'App needs access to your camera for face detection.',
                buttonNeutral: 'Ask Me Later',
                buttonNegative: 'Cancel',
                buttonPositive: 'OK',
              }
            );
            setIsPermissionGranted(granted === PermissionsAndroid.RESULTS.GRANTED);
          } else {
            setIsPermissionGranted(true);
          }
        } else {
          // iOS
          if (!hasPermission) {
            const permissionResult = await requestPermission();
            setIsPermissionGranted(permissionResult);
          } else {
            setIsPermissionGranted(true);
          }
        }
      } catch (err) {
        console.warn('Permission error:', err);
        setIsPermissionGranted(false);
      }
    };
    
    checkPermission();
    
    return () => {
      isMountedRef.current = false;
    };
  }, [hasPermission, requestPermission]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (countdownRef.current) {
        clearInterval(countdownRef.current);
        countdownRef.current = null;
      }
      if (resultTimeoutRef.current) {
        clearTimeout(resultTimeoutRef.current);
        resultTimeoutRef.current = null;
      }
    };
  }, []);

  // Face detection options with proper coordinate system
  const faceDetectionOptions = useMemo(() => ({
    performanceMode: 'fast' as const,
    landmarkMode: 'all' as const,
    classificationMode: 'all' as const,
    contourMode: 'none' as const,
    minFaceSize: 0.1,
    trackingEnabled: true,
    cameraFacing: 'front' as const,
    autoMode: true,
    windowWidth: windowWidth,
    windowHeight: windowHeight,
  }), []);

  // Safe face detector initialization - always call hook, handle errors in processor
  const faceDetector = useFaceDetector(faceDetectionOptions);

  // Throttled face update function
  const updateFacesThrottled = useCallback((newFaces: Face[]) => {
    const now = Date.now();
    if (now - lastFaceUpdateRef.current >= FACE_UPDATE_THROTTLE_MS) {
      lastFaceUpdateRef.current = now;
      if (isMountedRef.current) {
        setFaces(newFaces);
      }
    }
  }, []);

  // Safe frame processor with full error handling and throttling
  const frameProcessor = useFrameProcessor((frame) => {
    'worklet';
    try {
      // Check if face detector is available
      if (!faceDetector || !faceDetector.detectFaces) {
        return;
      }

      // Detect faces with error handling
      let detectedFaces: Face[] = [];
      try {
        detectedFaces = faceDetector.detectFaces(frame);
      } catch (detectError) {
        // Silently handle detection errors - don't crash
        return;
      }

      // Throttle updates to prevent JS thread blocking
      if (detectedFaces && Array.isArray(detectedFaces)) {
        runOnJS(updateFacesThrottled)(detectedFaces);
      }
    } catch (error) {
      // Catch all errors - never let frame processor crash the app
      // Don't log in worklet context to avoid performance issues
    }
  }, [faceDetector, updateFacesThrottled]);

  const codeScanner = useCodeScanner({
    codeTypes: ['qr', 'ean-13'],
    onCodeScanned: async () => {},
  });

  // Start timer when camera is ready
  useEffect(() => {
    if (!device || !isPermissionGranted || !cameraReady || timerStartedRef.current) {
      return;
    }
    
    timerStartedRef.current = true;
    
    // Start countdown
    countdownRef.current = setInterval(() => {
      if (isMountedRef.current) {
        setCountdown((prev) => {
          if (prev <= 1) {
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    // Set result after verification time
    resultTimeoutRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        setResult(alignmentAchievedRef.current ? 'success' : 'failure');
      }
    }, VERIFICATION_TIME_MS);

    return () => {
      if (countdownRef.current) {
        clearInterval(countdownRef.current);
        countdownRef.current = null;
      }
      if (resultTimeoutRef.current) {
        clearTimeout(resultTimeoutRef.current);
        resultTimeoutRef.current = null;
      }
    };
  }, [device, isPermissionGranted, cameraReady]);

  // Check if any face is within the alignment frame
  const isFaceInAlignment = useMemo(() => {
    if (!faces || faces.length === 0) {
      return false;
    }
    
    return faces.some((face) => {
      if (!face || !face.bounds) {
        return false;
      }
      
      const { bounds } = face;
      const faceCenterX = bounds.x + bounds.width / 2;
      const faceCenterY = bounds.y + bounds.height / 2;
      
      // Check if face center is within alignment frame
      const inBounds = (
        faceCenterX >= ALIGNMENT_X &&
        faceCenterX <= ALIGNMENT_X + ALIGNMENT_WIDTH &&
        faceCenterY >= ALIGNMENT_Y &&
        faceCenterY <= ALIGNMENT_Y + ALIGNMENT_HEIGHT &&
        bounds.width >= ALIGNMENT_WIDTH * 0.3 &&
        bounds.width <= ALIGNMENT_WIDTH * 0.9
      );
      
      if (inBounds) {
        alignmentAchievedRef.current = true;
      }
      
      return inBounds;
    });
  }, [faces]);

  const handleRestart = useCallback(() => {
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    if (resultTimeoutRef.current) {
      clearTimeout(resultTimeoutRef.current);
      resultTimeoutRef.current = null;
    }
    alignmentAchievedRef.current = false;
    timerStartedRef.current = false;
    setFaces([]);
    setCountdown(5);
    setResult('pending');
    setCameraReady(false);
  }, []);

  // Transform coordinates for front camera mirror effect
  const transformFaceBounds = useCallback((bounds: { x: number; y: number; width: number; height: number }) => {
    // Mirror horizontally for front camera
    const mirroredX = windowWidth - bounds.x - bounds.width;
    return {
      x: mirroredX,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
    };
  }, []);

  // Don't render camera until permission is granted
  if (!device || !isPermissionGranted) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0000ff" />
        <Text style={styles.loadingText}>
          {!isPermissionGranted ? 'Requesting camera permission...' : 'Loading Camera...'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Camera
        style={StyleSheet.absoluteFillObject}
        device={device}
        isActive={result === 'pending' && isPermissionGranted}
        codeScanner={codeScanner}
        frameProcessor={frameProcessor}
        onInitialized={() => {
          setCameraReady(true);
        }}
        onError={(error) => {
          console.error('Camera error:', error);
          // Don't crash - just log
        }}
      />
      
      {/* Alignment Frame - Shows green if face detected, red if not */}
      <View
        style={[
          styles.alignmentFrame,
          {
            borderColor: isFaceInAlignment ? '#00ff00' : '#ff0000',
            left: ALIGNMENT_X,
            top: ALIGNMENT_Y,
            width: ALIGNMENT_WIDTH,
            height: ALIGNMENT_HEIGHT,
          },
        ]}
      >
        {/* Corner indicators */}
        <View style={[styles.corner, styles.topLeft]} />
        <View style={[styles.corner, styles.topRight]} />
        <View style={[styles.corner, styles.bottomLeft]} />
        <View style={[styles.corner, styles.bottomRight]} />
        
        {/* Debug: Show alignment frame center */}
        {__DEV__ && (
          <View style={styles.centerDot} />
        )}
      </View>
      
      {/* Debug: Show alignment frame info */}
      {__DEV__ && (
        <View style={styles.debugOverlay}>
          <Text style={styles.debugText}>
            Alignment: x={Math.round(ALIGNMENT_X)}, y={Math.round(ALIGNMENT_Y)}
          </Text>
          <Text style={styles.debugText}>
            Size: {Math.round(ALIGNMENT_WIDTH)} x {Math.round(ALIGNMENT_HEIGHT)}
          </Text>
          <Text style={styles.debugText}>
            Faces: {faces.length} | In Alignment: {isFaceInAlignment ? 'YES' : 'NO'}
          </Text>
        </View>
      )}
      
      {/* Face detection overlays - with mirror transformation for front camera */}
      {faces.map((face, index) => {
        if (!face || !face.bounds) {
          return null;
        }
        
        const transformedBounds = transformFaceBounds(face.bounds);
        const faceCenterX = transformedBounds.x + transformedBounds.width / 2;
        const faceCenterY = transformedBounds.y + transformedBounds.height / 2;
        const isInAlignment = (
          faceCenterX >= ALIGNMENT_X &&
          faceCenterX <= ALIGNMENT_X + ALIGNMENT_WIDTH &&
          faceCenterY >= ALIGNMENT_Y &&
          faceCenterY <= ALIGNMENT_Y + ALIGNMENT_HEIGHT
        );
        
        return (
          <View
            key={`face-${index}`}
            style={[
              styles.faceBox,
              {
                borderColor: isInAlignment ? '#00ff00' : '#ffff00',
                left: transformedBounds.x,
                top: transformedBounds.y,
                width: transformedBounds.width,
                height: transformedBounds.height,
              },
            ]}
          />
        );
      })}
      
      <View style={styles.infoContainer}>
        <Text style={styles.overlayText}>
          {isFaceInAlignment
            ? '✓ Face Detected - Aligned'
            : faces.length > 0
            ? `Move face into alignment frame (${faces.length} detected)`
            : 'Point the camera at your face'}
        </Text>
        {result === 'pending' && (
          <Text style={styles.countdownText}>
            Checking in {countdown}s...
          </Text>
        )}
        {/* Debug info */}
        {__DEV__ && faces.length > 0 && (
          <Text style={styles.debugText}>
            Face: x={Math.round(faces[0].bounds.x)}, y={Math.round(faces[0].bounds.y)}, 
            w={Math.round(faces[0].bounds.width)}, h={Math.round(faces[0].bounds.height)}
          </Text>
        )}
      </View>

      {result !== 'pending' && (
        <View style={styles.resultOverlay}>
          <View
            style={[
              styles.resultCard,
              { borderColor: result === 'success' ? '#0f9d58' : '#b00020' },
            ]}>
            <Text
              style={[
                styles.resultTitle,
                { color: result === 'success' ? '#0f9d58' : '#b00020' },
              ]}>
              {result === 'success' ? 'Face Verified' : 'Verification Failed'}
            </Text>
            <Text style={styles.resultSubtitle}>
              {result === 'success'
                ? 'Face detected within alignment frame.'
                : 'No aligned face detected within 5 seconds.'}
            </Text>
            <TouchableOpacity style={styles.retryButton} onPress={handleRestart}>
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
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
  countdownText: {
    marginTop: 8,
    color: '#fff',
    fontSize: 14,
    textAlign: 'center',
  },
  debugText: {
    color: '#ffff00',
    fontSize: 12,
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 5,
    borderRadius: 4,
    marginTop: 5,
  },
  infoContainer: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
  },
  faceBox: {
    position: 'absolute',
    borderWidth: 2,
    backgroundColor: 'transparent',
    borderRadius: 4,
  },
  alignmentFrame: {
    position: 'absolute',
    borderWidth: 3,
    backgroundColor: 'transparent',
    borderRadius: 8,
  },
  corner: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderColor: '#fff',
  },
  topLeft: {
    top: -3,
    left: -3,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 8,
  },
  topRight: {
    top: -3,
    right: -3,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 8,
  },
  bottomLeft: {
    bottom: -3,
    left: -3,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 8,
  },
  bottomRight: {
    bottom: -3,
    right: -3,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 8,
  },
  centerDot: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 4,
    height: 4,
    backgroundColor: '#fff',
    borderRadius: 2,
    marginTop: -2,
    marginLeft: -2,
  },
  debugOverlay: {
    position: 'absolute',
    top: 50,
    left: 10,
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 8,
    borderRadius: 4,
  },
  resultOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  resultCard: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    borderWidth: 2,
    alignItems: 'center',
  },
  resultTitle: {
    fontSize: 28,
    fontWeight: '600',
    marginBottom: 12,
  },
  resultSubtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#333',
    marginBottom: 20,
  },
  retryButton: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    backgroundColor: '#1e88e5',
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
