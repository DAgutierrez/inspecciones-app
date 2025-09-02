import React, { useRef, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";

const TARGET_MIN = 0.2;
const TARGET_MAX = 0.35;
const CENTER_TOL = 0.12;

import { loadTensorflowModel, TensorflowModel } from "react-native-fast-tflite";

import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useFrameProcessor,
  type PhotoFile,
} from "react-native-vision-camera";

import * as FileSystem from "expo-file-system";

import { Canvas, Rect } from "@shopify/react-native-skia";
import { runOnJS } from "react-native-reanimated";
import { useResizePlugin } from "vision-camera-resize-plugin";

const MODEL_WIDTH = 320;
const MODEL_HEIGHT = 320;

const CLASS_NAMES = [
  "person",
  "bicycle",
  "car",
  "motorcycle",
  "airplane",
  "bus",
  "train",
  "truck",
  "boat",
  "traffic light",
  "fire hydrant" /* ... hasta 90 clases ... */,
];

type DetectionResult = {
  label: string;
  confidence: number;
  x: number;
  y: number;
  w: number;
  h: number;
};

type Detection = {
  box: [number, number, number, number]; // [ymin, xmin, ymax, xmax]
  score: number;
  classIndex: number;
};

export default function HomeScreen() {
  const cameraRef = useRef<Camera>(null);
  const device = useCameraDevice("back");
  const { hasPermission, requestPermission } = useCameraPermission();
  const [photo, setPhoto] = React.useState<PhotoFile | null>(null);
  const [model, setModel] = useState<TensorflowModel | null>(null);
  const [hint, setHint] = useState("Busca el vehículo");
  const { resize } = useResizePlugin();
  const [detections, setDetections] = useState<Detection[]>([]);

  type BoundingBox = {
    left: number | bigint;
    top: number | bigint;
    right: number | bigint;
    bottom: number | bigint;
  };

  const [boxes, setBoxes] = useState<BoundingBox[]>([]);

  const initializeModel = async () => {
    const loadedModel = await loadTensorflowModel(
      require("../../assets/model/1.tflite")
    );

    setModel(loadedModel);
  };

  React.useEffect(() => {
    (async () => {
      if (!hasPermission) {
        await requestPermission();
        await initializeModel();
      } else {
        await initializeModel();
      }
    })();
  }, [hasPermission, requestPermission]);

  const frameProcessor = useFrameProcessor(
    (frame) => {
      "worklet";
      if (model) {
        if (!frame || !frame.width || !frame.height) return;
        const resized = resize(frame, {
          scale: {
            width: 320,
            height: 320,
          },
          pixelFormat: "rgba",
          dataType: "uint8",
        });

        const tensor = new Uint8Array(1 * 320 * 320 * 3);
        let tIndex = 0;
        for (let i = 0; i < resized.length; i += 4) {
          tensor[tIndex++] = resized[i]; // R
          tensor[tIndex++] = resized[i + 1]; // G
          tensor[tIndex++] = resized[i + 2]; // B
        }

        const outputs = model.runSync([tensor]);

        const detected = [];

        const detection_boxes = outputs[0];
        const detection_classes = outputs[1];
        const detection_scores = outputs[2];
        const num_detections = outputs[3];
        console.log(`Detected ${num_detections[0]} objects!`);

        for (let i = 0; i < detection_boxes.length; i += 4) {
          const confidence = detection_scores[i / 4];
          if (confidence > 0.7) {
            detected.push({
              left: detection_boxes[i],
              top: detection_boxes[i + 1],
              right: Number(detection_boxes[i + 2]),
              bottom: Number(detection_boxes[i + 3]),
            });
          }
        }

        runOnJS(setBoxes)(detected);
        // const dets: Detection[] = boxes[0]
        //   .map((box, i) => {
        //     const classScores = scores[0][i];
        //     const maxScore = Math.max(...classScores);
        //     const classIndex = classScores.indexOf(maxScore);
        //     return {
        //       box: box as [number, number, number, number],
        //       score: maxScore,
        //       classIndex,
        //     };
        //   })
        //   .filter((det) => det.score > threshold);

        // setDetections(dets);

        // const detection_boxes = outputs[0];
        // const detection_classes = outputs[1];
        // const detection_scores = outputs[2];
        // const num_detections = outputs[3];
        // console.log(`Detected ${num_detections[0]} objects!`);
        // console.log("prueba");
      }
    },
    [model]
  );

  async function loadImageAsUint8Array(photoPath: string): Promise<Uint8Array> {
    const base64 = await FileSystem.readAsStringAsync(`file://${photoPath}`, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Convertir base64 a binario
    const binary = atob(base64);
    const buffer = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      buffer[i] = binary.charCodeAt(i);
    }
    return buffer;
  }

  if (!device) {
    return <Text>No hay cámara disponible</Text>;
  }

  if (!hasPermission) {
    return (
      <View style={styles.center}>
        <Text>La app necesita permiso de cámara</Text>
        <TouchableOpacity onPress={requestPermission} style={styles.btn}>
          <Text style={styles.btnText}>Conceder permiso</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const takePhoto = async () => {
    console.log("foto");
    try {
      const result = await cameraRef.current?.takePhoto({
        flash: "off",
      });
      if (result) setPhoto(result);
    } catch (e) {
      console.warn("Error al tomar foto", e);
    }
  };
  return (
    <ThemedView style={styles.titleContainer}>
      <ThemedText
        style={{ fontSize: 25, marginTop: 50, color: "#1E3A8A" }}
        type="title"
      >
        Toma de Fotos
      </ThemedText>

      <ThemedView
        id="camera-container"
        style={{
          display: "flex",
          width: "100%",
          flex: 2,
          backgroundColor: "#000",
          flexDirection: "column",
          marginTop: 10,
        }}
      >
        {/* Vista de cámara 
         
          */}
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={true}
          frameProcessor={frameProcessor}
          photo={true} // habilita captura de fotos
        />

        {/* Marco guía (rectángulo centrado) */}
        <View pointerEvents="none" style={styles.overlay}>
          <View style={styles.frame} />
          <Text style={styles.hint}>Alinea el vehículo dentro del marco</Text>
        </View>
      </ThemedView>

      <Canvas style={StyleSheet.absoluteFill}>
        {boxes.map((box, i) => (
          <Rect
            key={i}
            x={Number(box.left)}
            y={Number(box.top)}
            width={Number(box.right) - Number(box.left)}
            height={Number(box.bottom) - Number(box.top)}
            color="red"
            style="stroke"
            strokeWidth={3}
          />
        ))}
      </Canvas>

      <ThemedView
        id="action-container"
        style={{
          display: "flex",
          width: 200,
          height: 100,
          flex: 1,
          backgroundColor: "black",
          flexDirection: "column",
          marginTop: 10,
        }}
      >
        {/* Botón disparador */}
        <View style={styles.controls}>
          <TouchableOpacity onPress={takePhoto} style={styles.shutter} />
        </View>
      </ThemedView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  titleContainer: {
    display: "flex",
    flex: 1,
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  stepContainer: {
    gap: 8,
    marginBottom: 8,
  },
  reactLogo: {
    height: 178,
    width: 290,
    bottom: 0,
    left: 0,
    position: "absolute",
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  btn: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#111",
    borderRadius: 8,
  },
  btnText: { color: "#fff" },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  frame: {
    width: "80%",
    height: "45%",
    borderWidth: 3,
    borderColor: "#00E0FF",
    borderRadius: 16,
    backgroundColor: "transparent",
  },
  hint: {
    marginTop: 12,
    color: "#fff",
    textShadowColor: "#000",
    textShadowRadius: 4,
  },
  controls: {
    position: "absolute",
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 6,
    borderColor: "#fff",
    backgroundColor: "#ffffff20",
  },
  preview: {
    position: "absolute",
    bottom: 40,
    right: 24,
    alignItems: "center",
  },
});
