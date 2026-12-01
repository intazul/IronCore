import { useId } from 'react';
import { DiagramPose, EquipmentType, Exercise, MuscleGroup } from '../types/fitness';
import { resolveSecondaryMuscleGroups } from './BodyAnatomy2D';

interface ExercisePoseDiagramProps {
  exercise: Exercise;
  compact?: boolean;
}

interface JointAngles {
  view: 'front34' | 'side';
  stance:
    | 'stand'
    | 'wide'
    | 'hinge'
    | 'squat'
    | 'lunge'
    | 'bulgarian'
    | 'curtsy'
    | 'bench'
    | 'incline'
    | 'floor'
    | 'seated'
    | 'bridge';
  // Arm angles in degrees (0 = down, + = forward/up, 90 = horizontal front/out, 180 = overhead, - = behind)
  armAngle: number;
  forearmBend: number;
  // Optional opposite arm for alternating/unilateral lifts
  offArmAngle?: number;
  offForearmBend?: number;
  // Leg depth / knee bend (0..1)
  depth?: number;
  // Torso lean degrees from vertical
  torsoLean?: number;
  // Elevation block under forefoot for calf raises
  calfBlock?: boolean;
  // Two hands holding one shared weight vs dual weights
  singleSharedApparatus?: boolean;
  // Equipment placement mode
  holdStyle:
    | 'chest_center'
    | 'chest_extended'
    | 'overhead'
    | 'front_eye'
    | 'hang_thigh'
    | 'curl_top'
    | 'behind_head'
    | 'behind_neck_halo'
    | 'side_hip'
    | 'side_T'
    | 'hip_crease'
    | 'under_chest_bench'
    | 'back_shoulders'
    | 'front_rack'
    | 'forearm_knee'
    | 'floor_deadlift'
    | 'none';
  tiltDeg?: number;
}

function getStartPeakKinematics(pose: DiagramPose, equip: EquipmentType): { start: JointAngles; peak: JointAngles } {
  switch (pose) {
    case 'incline_press':
      return {
        start: { view: 'side', stance: 'incline', armAngle: 35, forearmBend: 85, torsoLean: 55, holdStyle: 'chest_center' },
        peak: { view: 'side', stance: 'incline', armAngle: 88, forearmBend: 8, torsoLean: 55, holdStyle: 'chest_extended' },
      };
    case 'flat_fly':
      return {
        start: { view: 'side', stance: 'bench', armAngle: 88, forearmBend: 6, torsoLean: 90, holdStyle: 'chest_extended' },
        peak: { view: 'side', stance: 'bench', armAngle: 22, forearmBend: 24, torsoLean: 90, holdStyle: 'chest_center' },
      };
    case 'floor_press':
      return {
        start: { view: 'side', stance: 'floor', armAngle: 16, forearmBend: 88, torsoLean: 90, singleSharedApparatus: true, holdStyle: 'chest_center' },
        peak: { view: 'side', stance: 'floor', armAngle: 90, forearmBend: 6, torsoLean: 90, singleSharedApparatus: true, holdStyle: 'chest_extended' },
      };
    case 'pushup':
      return {
        start: { view: 'side', stance: 'floor', armAngle: 88, forearmBend: 6, torsoLean: 12, depth: 0, holdStyle: 'none' },
        peak: { view: 'side', stance: 'floor', armAngle: 28, forearmBend: 85, torsoLean: 6, depth: 1, holdStyle: 'none' },
      };
    case 'plate_svend':
      return {
        start: { view: 'side', stance: 'incline', armAngle: 40, forearmBend: 86, torsoLean: 55, singleSharedApparatus: true, holdStyle: 'chest_center' },
        peak: { view: 'side', stance: 'incline', armAngle: 126, forearmBend: 8, torsoLean: 55, singleSharedApparatus: true, holdStyle: 'chest_extended' },
      };
    case 'plate_around_world':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 16, forearmBend: 18, singleSharedApparatus: true, holdStyle: 'hang_thigh' },
        peak: { view: 'front34', stance: 'stand', armAngle: 158, forearmBend: 24, singleSharedApparatus: true, holdStyle: 'overhead' },
      };
    case 'plate_chest_fly':
      return {
        start: { view: 'side', stance: 'bench', armAngle: 30, forearmBend: 22, torsoLean: 90, singleSharedApparatus: true, holdStyle: 'chest_extended' },
        peak: { view: 'side', stance: 'bench', armAngle: 94, forearmBend: 10, torsoLean: 90, singleSharedApparatus: true, holdStyle: 'chest_center' },
      };
    case 'bent_row':
      return {
        start: { view: 'side', stance: 'hinge', armAngle: 6, forearmBend: 4, torsoLean: 48, holdStyle: 'hang_thigh' },
        peak: { view: 'side', stance: 'hinge', armAngle: -28, forearmBend: 86, torsoLean: 48, holdStyle: 'under_chest_bench' },
      };
    case 'single_arm_row':
      return {
        start: { view: 'side', stance: 'hinge', armAngle: 5, forearmBend: 4, offArmAngle: 52, offForearmBend: 4, torsoLean: 60, holdStyle: 'hang_thigh' },
        peak: { view: 'side', stance: 'hinge', armAngle: -32, forearmBend: 88, offArmAngle: 52, offForearmBend: 4, torsoLean: 60, holdStyle: 'side_hip' },
      };
    case 'pendlay_row':
      return {
        start: { view: 'side', stance: 'hinge', armAngle: 0, forearmBend: 4, torsoLean: 78, holdStyle: 'floor_deadlift' },
        peak: { view: 'side', stance: 'hinge', armAngle: -24, forearmBend: 92, torsoLean: 78, holdStyle: 'under_chest_bench' },
      };
    case 'pullover':
      return {
        start: { view: 'side', stance: 'bench', armAngle: 90, forearmBend: 10, torsoLean: 90, singleSharedApparatus: true, holdStyle: 'chest_extended' },
        peak: { view: 'side', stance: 'bench', armAngle: 166, forearmBend: 16, torsoLean: 90, singleSharedApparatus: true, holdStyle: 'behind_head' },
      };
    case 'plate_seal_row':
      return {
        start: { view: 'side', stance: 'incline', armAngle: 6, forearmBend: 4, torsoLean: 52, singleSharedApparatus: true, holdStyle: 'hang_thigh' },
        peak: { view: 'side', stance: 'incline', armAngle: -26, forearmBend: 90, torsoLean: 52, singleSharedApparatus: true, holdStyle: 'under_chest_bench' },
      };
    case 'plate_shrug':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 8, forearmBend: 4, holdStyle: 'side_hip' },
        peak: { view: 'front34', stance: 'stand', armAngle: 12, forearmBend: 14, holdStyle: 'side_hip', tiltDeg: -10 },
      };
    case 'overhead_press':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 44, forearmBend: 102, holdStyle: 'chest_center' },
        peak: { view: 'front34', stance: 'stand', armAngle: 172, forearmBend: 5, holdStyle: 'overhead' },
      };
    case 'seated_overhead_press':
      return {
        start: { view: 'front34', stance: 'seated', armAngle: 52, forearmBend: 96, holdStyle: 'chest_center' },
        peak: { view: 'front34', stance: 'seated', armAngle: 170, forearmBend: 6, holdStyle: 'overhead' },
      };
    case 'arnold_press':
      return {
        start: { view: 'front34', stance: 'seated', armAngle: 36, forearmBend: 112, holdStyle: 'chest_center', tiltDeg: 18 },
        peak: { view: 'front34', stance: 'seated', armAngle: 172, forearmBend: 6, holdStyle: 'overhead', tiltDeg: 0 },
      };
    case 'lateral_raise':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 12, forearmBend: 10, holdStyle: 'side_hip' },
        peak: { view: 'front34', stance: 'stand', armAngle: 92, forearmBend: 12, holdStyle: 'side_T' },
      };
    case 'rear_delt_fly':
      return {
        start: { view: 'side', stance: 'hinge', armAngle: 8, forearmBend: 12, torsoLean: 62, holdStyle: 'hang_thigh' },
        peak: { view: 'side', stance: 'hinge', armAngle: 84, forearmBend: 16, torsoLean: 62, holdStyle: 'side_T' },
      };
    case 'front_raise':
      return {
        start: { view: 'side', stance: 'stand', armAngle: 14, forearmBend: 10, singleSharedApparatus: true, holdStyle: 'hang_thigh' },
        peak: { view: 'side', stance: 'stand', armAngle: 95, forearmBend: 8, singleSharedApparatus: true, holdStyle: 'front_eye' },
      };
    case 'plate_halo':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 64, forearmBend: 86, singleSharedApparatus: true, holdStyle: 'front_eye' },
        peak: { view: 'front34', stance: 'stand', armAngle: 146, forearmBend: 96, singleSharedApparatus: true, holdStyle: 'behind_neck_halo' },
      };
    case 'plate_bus_driver':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 88, forearmBend: 14, singleSharedApparatus: true, holdStyle: 'front_eye', tiltDeg: -26 },
        peak: { view: 'front34', stance: 'stand', armAngle: 88, forearmBend: 14, singleSharedApparatus: true, holdStyle: 'front_eye', tiltDeg: 28 },
      };
    case 'plate_upright_row':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 10, forearmBend: 8, singleSharedApparatus: true, holdStyle: 'hang_thigh' },
        peak: { view: 'front34', stance: 'stand', armAngle: 84, forearmBend: 84, singleSharedApparatus: true, holdStyle: 'chest_center' },
      };
    case 'bicep_curl':
      if (equip === 'dumbbell') {
        return {
          start: { view: 'front34', stance: 'stand', armAngle: 8, forearmBend: 6, offArmAngle: 8, offForearmBend: 6, holdStyle: 'side_hip' },
          peak: { view: 'front34', stance: 'stand', armAngle: 16, forearmBend: 118, offArmAngle: 8, offForearmBend: 8, holdStyle: 'curl_top' },
        };
      }
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 8, forearmBend: 6, holdStyle: 'hang_thigh' },
        peak: { view: 'front34', stance: 'stand', armAngle: 18, forearmBend: 116, holdStyle: 'curl_top' },
      };
    case 'hammer_curl':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 10, forearmBend: 6, holdStyle: 'side_hip', tiltDeg: 90 },
        peak: { view: 'front34', stance: 'stand', armAngle: 16, forearmBend: 110, holdStyle: 'curl_top', tiltDeg: 90 },
      };
    case 'concentration_curl':
      return {
        start: { view: 'side', stance: 'seated', armAngle: 18, forearmBend: 6, offArmAngle: 28, offForearmBend: 30, torsoLean: 24, holdStyle: 'hang_thigh' },
        peak: { view: 'side', stance: 'seated', armAngle: 22, forearmBend: 118, offArmAngle: 28, offForearmBend: 30, torsoLean: 24, holdStyle: 'curl_top' },
      };
    case 'plate_pinch_curl':
      return {
        start: { view: 'side', stance: 'stand', armAngle: 6, forearmBend: 6, singleSharedApparatus: true, holdStyle: 'side_hip' },
        peak: { view: 'side', stance: 'stand', armAngle: 14, forearmBend: 108, singleSharedApparatus: true, holdStyle: 'curl_top' },
      };
    case 'plate_drag_curl':
      return {
        start: { view: 'side', stance: 'stand', armAngle: 10, forearmBend: 10, singleSharedApparatus: true, holdStyle: 'hang_thigh' },
        peak: { view: 'side', stance: 'stand', armAngle: -24, forearmBend: 108, singleSharedApparatus: true, holdStyle: 'chest_center' },
      };
    case 'skull_crusher':
      return {
        start: { view: 'side', stance: 'bench', armAngle: 98, forearmBend: 6, torsoLean: 90, holdStyle: 'chest_extended' },
        peak: { view: 'side', stance: 'bench', armAngle: 104, forearmBend: 106, torsoLean: 90, holdStyle: 'behind_head' },
      };
    case 'overhead_tricep':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 166, forearmBend: 108, singleSharedApparatus: true, holdStyle: 'behind_head' },
        peak: { view: 'front34', stance: 'stand', armAngle: 174, forearmBend: 4, singleSharedApparatus: true, holdStyle: 'overhead' },
      };
    case 'plate_close_press':
      return {
        start: { view: 'side', stance: 'bench', armAngle: 20, forearmBend: 88, torsoLean: 90, singleSharedApparatus: true, holdStyle: 'chest_center' },
        peak: { view: 'side', stance: 'bench', armAngle: 90, forearmBend: 5, torsoLean: 90, singleSharedApparatus: true, holdStyle: 'chest_extended' },
      };
    case 'plate_tricep_kickback':
      return {
        start: { view: 'side', stance: 'hinge', armAngle: -26, forearmBend: 92, torsoLean: 54, singleSharedApparatus: true, holdStyle: 'side_hip' },
        peak: { view: 'side', stance: 'hinge', armAngle: -32, forearmBend: 5, torsoLean: 54, singleSharedApparatus: true, holdStyle: 'side_hip' },
      };
    case 'wrist_curl':
      return {
        start: { view: 'side', stance: 'seated', armAngle: 48, forearmBend: 45, torsoLean: 22, holdStyle: 'forearm_knee', tiltDeg: 28 },
        peak: { view: 'side', stance: 'seated', armAngle: 48, forearmBend: 45, torsoLean: 22, holdStyle: 'forearm_knee', tiltDeg: -30 },
      };
    case 'reverse_wrist_curl':
      return {
        start: { view: 'side', stance: 'seated', armAngle: 46, forearmBend: 48, torsoLean: 22, holdStyle: 'forearm_knee', tiltDeg: 24 },
        peak: { view: 'side', stance: 'seated', armAngle: 46, forearmBend: 48, torsoLean: 22, holdStyle: 'forearm_knee', tiltDeg: -34 },
      };
    case 'plate_pinch_hold':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 10, forearmBend: 4, holdStyle: 'side_hip' },
        peak: { view: 'front34', stance: 'stand', armAngle: 16, forearmBend: 14, holdStyle: 'side_hip', tiltDeg: -8 },
      };
    case 'farmers_carry':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 10, forearmBend: 4, depth: 0.1, holdStyle: 'side_hip' },
        peak: { view: 'front34', stance: 'lunge', armAngle: 10, forearmBend: 4, depth: 0.25, holdStyle: 'side_hip' },
      };
    case 'back_squat':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 46, forearmBend: 112, depth: 0, holdStyle: 'back_shoulders' },
        peak: { view: 'front34', stance: 'squat', armAngle: 48, forearmBend: 110, depth: 1, torsoLean: 22, holdStyle: 'back_shoulders' },
      };
    case 'front_squat':
      return {
        start: { view: 'side', stance: 'stand', armAngle: 88, forearmBend: 92, depth: 0, holdStyle: 'front_rack' },
        peak: { view: 'side', stance: 'squat', armAngle: 92, forearmBend: 92, depth: 1, torsoLean: 14, holdStyle: 'front_rack' },
      };
    case 'goblet_squat':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 36, forearmBend: 92, depth: 0, singleSharedApparatus: true, holdStyle: 'chest_center' },
        peak: { view: 'front34', stance: 'squat', armAngle: 44, forearmBend: 92, depth: 1, torsoLean: 16, singleSharedApparatus: true, holdStyle: 'chest_center' },
      };
    case 'bulgarian_split_squat':
      return {
        start: { view: 'side', stance: 'bulgarian', armAngle: 6, forearmBend: 5, depth: 0.12, holdStyle: 'side_hip' },
        peak: { view: 'side', stance: 'bulgarian', armAngle: 8, forearmBend: 8, depth: 0.95, torsoLean: 14, holdStyle: 'side_hip' },
      };
    case 'split_squat':
      return {
        start: { view: 'side', stance: 'lunge', armAngle: 34, forearmBend: 82, depth: 0.15, singleSharedApparatus: true, holdStyle: 'chest_center' },
        peak: { view: 'side', stance: 'lunge', armAngle: 36, forearmBend: 82, depth: 0.95, torsoLean: 12, singleSharedApparatus: true, holdStyle: 'chest_center' },
      };
    case 'lunge':
      return {
        start: { view: 'side', stance: 'stand', armAngle: 6, forearmBend: 5, depth: 0, holdStyle: 'side_hip' },
        peak: { view: 'side', stance: 'lunge', armAngle: 6, forearmBend: 8, depth: 0.9, torsoLean: 12, holdStyle: 'side_hip' },
      };
    case 'overhead_lunge':
      return {
        start: { view: 'side', stance: 'stand', armAngle: 174, forearmBend: 4, depth: 0, singleSharedApparatus: true, holdStyle: 'overhead' },
        peak: { view: 'side', stance: 'lunge', armAngle: 174, forearmBend: 4, depth: 0.92, singleSharedApparatus: true, holdStyle: 'overhead' },
      };
    case 'sumo_squat':
      return {
        start: { view: 'front34', stance: 'wide', armAngle: 6, forearmBend: 4, depth: 0, singleSharedApparatus: true, holdStyle: 'hang_thigh' },
        peak: { view: 'front34', stance: 'wide', armAngle: 12, forearmBend: 6, depth: 1, torsoLean: 16, singleSharedApparatus: true, holdStyle: 'hang_thigh' },
      };
    case 'curtsy_lunge':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 12, forearmBend: 10, depth: 0, singleSharedApparatus: equip === 'plate', holdStyle: equip === 'plate' ? 'chest_center' : 'side_hip' },
        peak: { view: 'front34', stance: 'curtsy', armAngle: 16, forearmBend: 12, depth: 0.95, torsoLean: 14, singleSharedApparatus: equip === 'plate', holdStyle: equip === 'plate' ? 'chest_center' : 'side_hip' },
      };
    case 'rdl':
      return {
        start: { view: 'side', stance: 'stand', armAngle: 8, forearmBend: 4, torsoLean: 6, holdStyle: 'hang_thigh' },
        peak: { view: 'side', stance: 'hinge', armAngle: 14, forearmBend: 4, torsoLean: 66, holdStyle: 'hang_thigh' },
      };
    case 'deadlift':
      return {
        start: { view: 'side', stance: 'hinge', armAngle: 10, forearmBend: 4, torsoLean: 56, depth: 0.55, holdStyle: 'floor_deadlift' },
        peak: { view: 'side', stance: 'stand', armAngle: 6, forearmBend: 4, torsoLean: 4, depth: 0, holdStyle: 'hang_thigh' },
      };
    case 'good_morning':
      return {
        start: { view: 'side', stance: 'stand', armAngle: 40, forearmBend: 88, torsoLean: 4, singleSharedApparatus: true, holdStyle: 'chest_center' },
        peak: { view: 'side', stance: 'hinge', armAngle: 45, forearmBend: 88, torsoLean: 68, singleSharedApparatus: true, holdStyle: 'chest_center' },
      };
    case 'hip_thrust':
      return {
        start: { view: 'side', stance: 'bridge', armAngle: 22, forearmBend: 30, depth: 0, holdStyle: 'hip_crease' },
        peak: { view: 'side', stance: 'bridge', armAngle: 22, forearmBend: 30, depth: 1, holdStyle: 'hip_crease' },
      };
    case 'glute_bridge':
      return {
        start: { view: 'side', stance: 'bridge', armAngle: 18, forearmBend: 35, depth: 0, singleSharedApparatus: true, holdStyle: 'hip_crease' },
        peak: { view: 'side', stance: 'bridge', armAngle: 18, forearmBend: 35, depth: 1, singleSharedApparatus: true, holdStyle: 'hip_crease' },
      };
    case 'single_leg_rdl':
      return {
        start: { view: 'side', stance: 'stand', armAngle: 8, forearmBend: 5, torsoLean: 4, singleSharedApparatus: true, holdStyle: 'hang_thigh' },
        peak: { view: 'side', stance: 'hinge', armAngle: 14, forearmBend: 5, torsoLean: 74, depth: 1, singleSharedApparatus: true, holdStyle: 'hang_thigh' },
      };
    case 'calf_raise':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 42, forearmBend: 105, depth: 0, calfBlock: true, holdStyle: 'back_shoulders' },
        peak: { view: 'front34', stance: 'stand', armAngle: 42, forearmBend: 105, depth: 1, calfBlock: true, holdStyle: 'back_shoulders' },
      };
    case 'single_calf_raise':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 10, forearmBend: 4, depth: 0, calfBlock: true, offArmAngle: 18, holdStyle: 'side_hip' },
        peak: { view: 'front34', stance: 'stand', armAngle: 10, forearmBend: 4, depth: 1, calfBlock: true, offArmAngle: 18, holdStyle: 'side_hip' },
      };
    case 'seated_calf_raise':
      return {
        start: { view: 'side', stance: 'seated', armAngle: 44, forearmBend: 48, depth: 0, calfBlock: true, singleSharedApparatus: true, holdStyle: 'forearm_knee' },
        peak: { view: 'side', stance: 'seated', armAngle: 44, forearmBend: 48, depth: 1, calfBlock: true, singleSharedApparatus: true, holdStyle: 'forearm_knee' },
      };
    case 'hollow_hold':
      return {
        start: { view: 'side', stance: 'floor', armAngle: 170, forearmBend: 4, torsoLean: 88, depth: 0, holdStyle: 'none' },
        peak: { view: 'side', stance: 'floor', armAngle: 170, forearmBend: 4, torsoLean: 72, depth: 1, holdStyle: 'none' },
      };
    case 'russian_twist':
      return {
        start: { view: 'side', stance: 'seated', armAngle: 44, forearmBend: 64, torsoLean: -36, tiltDeg: -18, singleSharedApparatus: true, holdStyle: 'chest_center' },
        peak: { view: 'side', stance: 'seated', armAngle: 48, forearmBend: 54, torsoLean: -36, tiltDeg: 24, singleSharedApparatus: true, holdStyle: 'chest_center' },
      };
    case 'overhead_march':
      return {
        start: { view: 'front34', stance: 'stand', armAngle: 174, forearmBend: 4, depth: 0, singleSharedApparatus: true, holdStyle: 'overhead' },
        peak: { view: 'front34', stance: 'lunge', armAngle: 174, forearmBend: 4, depth: 0.72, singleSharedApparatus: true, holdStyle: 'overhead' },
      };
    case 'plate_situp':
      return {
        start: { view: 'side', stance: 'floor', armAngle: 88, forearmBend: 8, torsoLean: 88, singleSharedApparatus: true, holdStyle: 'chest_extended' },
        peak: { view: 'side', stance: 'seated', armAngle: 138, forearmBend: 8, torsoLean: -18, singleSharedApparatus: true, holdStyle: 'overhead' },
      };
    case 'woodchopper':
      return {
        start: { view: 'front34', stance: 'wide', armAngle: 24, forearmBend: 18, torsoLean: 24, tiltDeg: -26, singleSharedApparatus: true, holdStyle: 'hang_thigh' },
        peak: { view: 'front34', stance: 'wide', armAngle: 146, forearmBend: 12, torsoLean: -8, tiltDeg: 22, singleSharedApparatus: true, holdStyle: 'overhead' },
      };
  }
}

interface MusclePalette {
  primaryId: string;
  secondaryId: string;
  grayLightId: string;
  grayMidId: string;
  grayDeepId: string;
  plateGradId: string;
  barGradId: string;
}

function getZoneFill(
  zone: MuscleGroup | 'Chest' | 'Back' | 'Shoulders' | 'Biceps' | 'Triceps' | 'Forearms' | 'Core' | 'Glutes' | 'Quads' | 'Hamstrings' | 'Calves',
  primary: MuscleGroup,
  secondarySet: Set<MuscleGroup>,
  palette: MusclePalette,
  fallbackId?: string
): string {
  if (primary === zone) return `url(#${palette.primaryId})`;
  if (secondarySet.has(zone)) return `url(#${palette.secondaryId})`;
  return `url(#${fallbackId || palette.grayLightId})`;
}

function getZoneOpacity(zone: MuscleGroup, primary: MuscleGroup, secondarySet: Set<MuscleGroup>): number {
  if (primary === zone) return 1;
  if (secondarySet.has(zone)) return 0.78;
  return 1;
}

function renderSculptedLimb(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r1: number,
  r2: number,
  fill: string,
  outline = '#484852',
  isRed = false
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const belly = Math.max(r1, r2) * 1.12;

  const p1x = x1 + nx * r1;
  const p1y = y1 + ny * r1;
  const p2x = mx + nx * belly;
  const p2y = my + ny * belly;
  const p3x = x2 + nx * r2;
  const p3y = y2 + ny * r2;

  const q3x = x2 - nx * r2;
  const q3y = y2 - ny * r2;
  const q2x = mx - nx * belly;
  const q2y = my - ny * belly;
  const q1x = x1 - nx * r1;
  const q1y = y1 - ny * r1;

  const d = `M ${p1x.toFixed(1)} ${p1y.toFixed(1)} Q ${p2x.toFixed(1)} ${p2y.toFixed(1)} ${p3x.toFixed(1)} ${p3y.toFixed(1)} A ${r2} ${r2} 0 0 1 ${q3x.toFixed(1)} ${q3y.toFixed(1)} Q ${q2x.toFixed(1)} ${q2y.toFixed(1)} ${q1x.toFixed(1)} ${q1y.toFixed(1)} A ${r1} ${r1} 0 0 1 ${p1x.toFixed(1)} ${p1y.toFixed(1)} Z`;

  return (
    <g>
      <path d={d} fill={fill} stroke={outline} strokeWidth="0.95" strokeLinejoin="round" />
      {/* Subtle anatomical muscle fiber striation along center axis */}
      <line
        x1={x1 + dx * 0.18 + nx * (belly * 0.25)}
        y1={y1 + dy * 0.18 + ny * (belly * 0.25)}
        x2={x1 + dx * 0.82 + nx * (r2 * 0.25)}
        y2={y1 + dy * 0.82 + ny * (r2 * 0.25)}
        stroke={isRed ? '#7f1d1d' : '#71717a'}
        strokeOpacity="0.32"
        strokeWidth="0.65"
        strokeLinecap="round"
      />
      <line
        x1={x1 + dx * 0.22 - nx * (belly * 0.22)}
        y1={y1 + dy * 0.22 - ny * (belly * 0.22)}
        x2={x1 + dx * 0.78 - nx * (r2 * 0.22)}
        y2={y1 + dy * 0.78 - ny * (r2 * 0.22)}
        stroke={isRed ? '#7f1d1d' : '#71717a'}
        strokeOpacity="0.24"
        strokeWidth="0.55"
        strokeLinecap="round"
      />
    </g>
  );
}

function renderSculptedHead(cx: number, cy: number, facing: 'side' | 'front34', palette: MusclePalette) {
  if (facing === 'front34') {
    return (
      <g transform={`translate(${cx}, ${cy})`}>
        {/* Neck / Sternocleidomastoid */}
        <path d="M -4 6 L -5 13 L 5 13 L 4 6 Z" fill={`url(#${palette.grayMidId})`} stroke="#52525b" strokeWidth="0.7" />
        {/* Head */}
        <path
          d="M -6.5 -4 C -7 -10.5, 7 -10.5, 6.5 -4 C 7 1, 5.5 6.5, 0.5 8.5 C -4 7.5, -6.5 2, -6.5 -4 Z"
          fill={`url(#${palette.grayLightId})`}
          stroke="#484852"
          strokeWidth="0.9"
        />
        {/* Close-cropped hair cap */}
        <path
          d="M -6.4 -4.5 C -6.5 -10.5, 6.6 -10.5, 6.4 -4.5 C 4.5 -7, -2 -7.5, -6.4 -4.5 Z"
          fill="#27272a"
        />
        {/* Ear & brow shading */}
        <ellipse cx="-6.3" cy="-1.5" rx="1.2" ry="2.2" fill={`url(#${palette.grayMidId})`} stroke="#52525b" strokeWidth="0.6" />
        <path d="M -1.5 -2.8 Q 1 -3.4 3.2 -2.6" fill="none" stroke="#52525b" strokeWidth="0.7" strokeLinecap="round" />
        <path d="M 1.5 -0.2 L 2.2 1.6 L 1.1 2" fill="none" stroke="#62626d" strokeWidth="0.6" strokeLinecap="round" />
      </g>
    );
  }

  return (
    <g transform={`translate(${cx}, ${cy})`}>
      <path d="M -3.5 5 L -5 12 L 3.5 12 L 3.5 5 Z" fill={`url(#${palette.grayMidId})`} stroke="#52525b" strokeWidth="0.7" />
      <path
        d="M -7 -3 C -7 -10, 6.5 -10.5, 7 -3.5 L 8.2 -1 L 7 0.5 L 6.8 4.2 C 5.5 7.5, 0 8.5, -4 6.5 C -6.8 4.5, -7 0.5, -7 -3 Z"
        fill={`url(#${palette.grayLightId})`}
        stroke="#484852"
        strokeWidth="0.9"
      />
      <path
        d="M -7 -2.8 C -7 -10, 5.8 -10.5, 6.5 -5 C 3 -6.5, -2 -5.5, -4.5 -2 C -5.5 0.5, -7 0.2, -7 -2.8 Z"
        fill="#27272a"
      />
      <ellipse cx="-2.8" cy="-1" rx="1.3" ry="2.3" fill={`url(#${palette.grayMidId})`} stroke="#52525b" strokeWidth="0.6" />
    </g>
  );
}

function renderApparatus(
  equip: EquipmentType,
  cx: number,
  cy: number,
  holdStyle: JointAngles['holdStyle'],
  palette: MusclePalette,
  tiltDeg = 0,
  barWidth = 66
) {
  if (equip === 'bodyweight' || holdStyle === 'none') return null;

  return (
    <g transform={`translate(${cx}, ${cy}) rotate(${tiltDeg})`}>
      {equip === 'plate' && (
        <g>
          <circle cx="0" cy="0" r="15.5" fill={`url(#${palette.plateGradId})`} stroke="#09090b" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="12.2" fill="none" stroke="#52525b" strokeWidth="1" />
          <circle cx="0" cy="0" r="3.6" fill="#ffffff" stroke="#52525b" strokeWidth="1.1" />
          <rect x="-10" y="-2.2" width="3.5" height="4.4" rx="1.2" fill="#d4d4d8" opacity="0.65" />
          <rect x="6.5" y="-2.2" width="3.5" height="4.4" rx="1.2" fill="#d4d4d8" opacity="0.65" />
        </g>
      )}
      {equip === 'dumbbell' && (
        <g>
          <rect x="-13" y="-2" width="26" height="4" rx="1.5" fill={`url(#${palette.barGradId})`} />
          <rect x="-16" y="-6.8" width="6.5" height="13.6" rx="1.8" fill={`url(#${palette.plateGradId})`} stroke="#09090b" strokeWidth="0.9" />
          <rect x="9.5" y="-6.8" width="6.5" height="13.6" rx="1.8" fill={`url(#${palette.plateGradId})`} stroke="#09090b" strokeWidth="0.9" />
        </g>
      )}
      {equip === 'barbell' && (
        <g>
          <rect x={-barWidth / 2} y="-1.7" width={barWidth} height="3.4" rx="1.5" fill={`url(#${palette.barGradId})`} />
          <rect x={-barWidth / 2 + 2} y="-12.5" width="4.8" height="25" rx="1.4" fill={`url(#${palette.plateGradId})`} stroke="#09090b" strokeWidth="0.8" />
          <rect x={-barWidth / 2 + 7.5} y="-9.5" width="3.2" height="19" rx="1" fill="#27272a" />
          <rect x={barWidth / 2 - 6.8} y="-12.5" width="4.8" height="25" rx="1.4" fill={`url(#${palette.plateGradId})`} stroke="#09090b" strokeWidth="0.8" />
          <rect x={barWidth / 2 - 10.7} y="-9.5" width="3.2" height="19" rx="1" fill="#27272a" />
        </g>
      )}
    </g>
  );
}

function AnatomicalFront34Figure({
  xOffset,
  angles,
  primary,
  secondarySet,
  equip,
  palette,
}: {
  xOffset: number;
  angles: JointAngles;
  primary: MuscleGroup;
  secondarySet: Set<MuscleGroup>;
  equip: EquipmentType;
  palette: MusclePalette;
}) {
  const baseY = 176;
  const depth = angles.depth ?? 0;
  const heelRaise = angles.calfBlock ? depth * 7 : 0;
  const hipDrop =
    angles.stance === 'squat' || angles.stance === 'wide'
      ? depth * 32
      : angles.stance === 'lunge' || angles.stance === 'curtsy'
        ? depth * 22
        : 0;

  const leanDeg = angles.torsoLean ?? 0;
  const leanShiftX = Math.sin((leanDeg * Math.PI) / 180) * 14;
  const leanShrinkY = Math.cos((leanDeg * Math.PI) / 180);

  const hipX = xOffset;
  const hipY = (angles.stance === 'seated' ? 124 : 104) + hipDrop - heelRaise;
  const torsoH = (angles.stance === 'seated' ? 38 : 42) * Math.max(0.76, leanShrinkY);
  const shoulderCenterX = hipX + leanShiftX * 0.4;
  const shoulderY = hipY - torsoH;
  const headX = shoulderCenterX + leanShiftX * 0.15;
  const headY = shoulderY - 17;

  // Shoulder sockets (left & right for 3/4 front view)
  const shW = 14.5;
  const shLX = shoulderCenterX - shW;
  const shRX = shoulderCenterX + shW;

  // Compute limb joints in 2D frontal/3-quarter projection
  const computeArm = (side: -1 | 1, aDeg: number, bendDeg: number) => {
    const rad = (aDeg * Math.PI) / 180;
    const isOverheadOrSide =
      angles.holdStyle === 'side_T' ||
      angles.holdStyle === 'overhead' ||
      angles.holdStyle === 'back_shoulders' ||
      angles.holdStyle === 'behind_head' ||
      angles.holdStyle === 'behind_neck_halo' ||
      angles.holdStyle === 'side_hip' ||
      angles.holdStyle === 'curl_top';

    const sx = side === -1 ? shLX : shRX;
    const sy = shoulderY + 2;

    if (angles.singleSharedApparatus || equip === 'barbell') {
      // Both hands converge toward center apparatus or wide grip bar
      const spread = equip === 'barbell' ? 19 : 7;
      if (angles.holdStyle === 'overhead' || angles.holdStyle === 'behind_head') {
        const ex = sx + side * 6;
        const ey = sy - Math.sin(rad * 0.5) * 20;
        const hx = shoulderCenterX + side * spread;
        const hy = angles.holdStyle === 'behind_head' ? headY - 4 : shoulderY - 36;
        return { sx, sy, ex, ey, hx, hy };
      }
      if (angles.holdStyle === 'back_shoulders') {
        const ex = sx + side * 8;
        const ey = sy + 12;
        const hx = sx + side * 6;
        const hy = sy - 5;
        return { sx, sy, ex, ey, hx, hy };
      }
      const reachY = Math.cos(rad) * 22;
      const outX = side * (Math.sin(rad * 0.65) * 6 + spread);
      const ex = sx + side * 4;
      const ey = sy + reachY * 0.52;
      const bendRad = ((aDeg + bendDeg) * Math.PI) / 180;
      const hx = shoulderCenterX + outX * 0.85;
      const hy = ey + Math.cos(bendRad) * 19;
      return { sx, sy, ex, ey, hx, hy };
    }

    if (isOverheadOrSide) {
      const ex = sx + side * Math.sin(rad) * 21;
      const ey = sy + Math.cos(rad) * 21;
      const foreRad = ((aDeg + bendDeg) * Math.PI) / 180;
      const hx = ex + side * Math.sin(foreRad) * 18;
      const hy = ey + Math.cos(foreRad) * 18;
      return { sx, sy, ex, ey, hx, hy };
    }

    const ex = sx + side * 4;
    const ey = sy + Math.cos(rad) * 21;
    const foreRad = ((aDeg + bendDeg) * Math.PI) / 180;
    const hx = ex + side * 2;
    const hy = ey + Math.cos(foreRad) * 18;
    return { sx, sy, ex, ey, hx, hy };
  };

  const leftArm = computeArm(-1, angles.armAngle, angles.forearmBend);
  const rightArm = computeArm(
    1,
    angles.offArmAngle ?? angles.armAngle,
    angles.offForearmBend ?? angles.forearmBend
  );

  // Leg coordinates
  const stanceSpread =
    angles.stance === 'wide' ? 20 : angles.stance === 'curtsy' ? 10 : angles.stance === 'squat' ? 14 : 9.5;
  const leftKneeX =
    angles.stance === 'curtsy'
      ? hipX + 6
      : angles.stance === 'lunge'
        ? hipX - 8
        : hipX - stanceSpread - depth * 6;
  const rightKneeX =
    angles.stance === 'curtsy'
      ? hipX - 10
      : angles.stance === 'lunge'
        ? hipX + 12
        : hipX + stanceSpread + depth * 6;

  const kneeY =
    angles.stance === 'seated'
      ? hipY + 4
      : angles.stance === 'lunge'
        ? 130 - depth * 12
        : 138 + hipDrop * 0.4 - heelRaise;

  const leftFootX = angles.stance === 'curtsy' ? hipX + 14 : hipX - stanceSpread;
  const rightFootX = angles.stance === 'curtsy' ? hipX - 6 : hipX + stanceSpread;
  const leftFootY = angles.stance === 'seated' ? baseY - 2 - heelRaise : baseY - 2 - heelRaise;
  const rightFootY =
    angles.stance === 'lunge'
      ? baseY - 2 - depth * 10
      : angles.stance === 'curtsy'
        ? baseY - 4
        : baseY - 2 - heelRaise;

  const chestFill = getZoneFill('Chest', primary, secondarySet, palette);
  const absFill = getZoneFill('Core', primary, secondarySet, palette);
  const deltFill = getZoneFill('Shoulders', primary, secondarySet, palette);
  const bicepFill = getZoneFill('Biceps', primary, secondarySet, palette);
  const tricepFill = getZoneFill('Triceps', primary, secondarySet, palette);
  const armUpperFill = primary === 'Triceps' || secondarySet.has('Triceps') ? tricepFill : bicepFill;
  const forearmFill = getZoneFill('Forearms', primary, secondarySet, palette);
  const quadFill = getZoneFill('Quads', primary, secondarySet, palette);
  const hamFill = getZoneFill('Hamstrings', primary, secondarySet, palette);
  const thighFill = primary === 'Hamstrings' || secondarySet.has('Hamstrings') ? hamFill : quadFill;
  const gluteFill = getZoneFill('Glutes', primary, secondarySet, palette);
  const calfFill = getZoneFill('Calves', primary, secondarySet, palette);
  const backTrapFill = getZoneFill('Back', primary, secondarySet, palette);

  const isChestRed = primary === 'Chest' || secondarySet.has('Chest');
  const isCoreRed = primary === 'Core' || secondarySet.has('Core');
  const isArmRed = primary === 'Biceps' || primary === 'Triceps' || secondarySet.has('Biceps') || secondarySet.has('Triceps');
  const isForearmRed = primary === 'Forearms' || secondarySet.has('Forearms');
  const isThighRed = primary === 'Quads' || primary === 'Hamstrings' || secondarySet.has('Quads') || secondarySet.has('Hamstrings');
  const isCalfRed = primary === 'Calves' || secondarySet.has('Calves');

  // Apparatus coordinates
  const midHandX = (leftArm.hx + rightArm.hx) / 2;
  const midHandY = (leftArm.hy + rightArm.hy) / 2;

  return (
    <g>
      {/* Subtle ground floor shadow */}
      <ellipse cx={xOffset} cy={baseY + 1} rx="34" ry="2.5" fill="#e4e4e7" />
      {angles.calfBlock && (
        <rect x={xOffset - 18} y={baseY - 6} width="36" height="6" rx="1.5" fill="#71717a" stroke="#3f3f46" strokeWidth="0.7" />
      )}
      {angles.stance === 'seated' && (
        <g>
          <rect x={xOffset - 22} y={hipY + 5} width="44" height="6.5" rx="2.5" fill="#27272a" />
          <rect x={xOffset - 17} y={hipY + 11.5} width="4.5" height={baseY - hipY - 11.5} fill="#a1a1aa" stroke="#52525b" strokeWidth="0.6" />
          <rect x={xOffset + 12.5} y={hipY + 11.5} width="4.5" height={baseY - hipY - 11.5} fill="#a1a1aa" stroke="#52525b" strokeWidth="0.6" />
        </g>
      )}

      {/* Barbell behind neck if back squat/calf raise */}
      {equip === 'barbell' && angles.holdStyle === 'back_shoulders' &&
        renderApparatus('barbell', shoulderCenterX, shoulderY - 1, angles.holdStyle, palette, 0, 74)}

      {/* Legs */}
      {renderSculptedLimb(hipX - 7, hipY + 2, leftKneeX, kneeY, 8.2, 6.2, thighFill, '#484852', isThighRed)}
      {renderSculptedLimb(leftKneeX, kneeY, leftFootX, leftFootY, 5.8, 3.2, calfFill, '#484852', isCalfRed)}
      <ellipse cx={leftFootX - 1} cy={leftFootY + 1.5} rx="5" ry="2.4" fill={`url(#${palette.grayMidId})`} stroke="#484852" strokeWidth="0.7" />

      {renderSculptedLimb(hipX + 7, hipY + 2, rightKneeX, kneeY, 8.2, 6.2, thighFill, '#484852', isThighRed)}
      {renderSculptedLimb(rightKneeX, kneeY, rightFootX, rightFootY, 5.8, 3.2, calfFill, '#484852', isCalfRed)}
      <ellipse cx={rightFootX + 1} cy={rightFootY + 1.5} rx="5" ry="2.4" fill={`url(#${palette.grayMidId})`} stroke="#484852" strokeWidth="0.7" />

      {/* Pelvis / Shorts */}
      <path
        d={`M ${hipX - 13} ${hipY - 5} L ${hipX + 13} ${hipY - 5} L ${hipX + 15} ${hipY + 8} Q ${hipX} ${hipY + 11} ${hipX - 15} ${hipY + 8} Z`}
        fill={primary === 'Glutes' || secondarySet.has('Glutes') ? gluteFill : '#27272a'}
        stroke="#18181b"
        strokeWidth="0.8"
      />

      {/* Torso V-Taper + Traps */}
      <path
        d={`M ${shoulderCenterX - 7} ${shoulderY - 8} L ${shoulderCenterX} ${shoulderY - 11} L ${shoulderCenterX + 7} ${shoulderY - 8} L ${shRX + 2} ${shoulderY} L ${shLX - 2} ${shoulderY} Z`}
        fill={backTrapFill}
        stroke="#52525b"
        strokeWidth="0.7"
      />
      <path
        d={`M ${shLX} ${shoulderY} L ${shRX} ${shoulderY} L ${hipX + 12} ${hipY - 4} L ${hipX - 12} ${hipY - 4} Z`}
        fill={`url(#${palette.grayLightId})`}
        stroke="#484852"
        strokeWidth="0.9"
      />

      {/* Sculpted Pectorals */}
      <path
        d={`M ${shoulderCenterX - 1} ${shoulderY + 2} C ${shoulderCenterX - 8} ${shoulderY + 1}, ${shLX + 1} ${shoulderY + 3}, ${shLX + 1} ${shoulderY + 9} C ${shLX + 2} ${shoulderY + 15}, ${shoulderCenterX - 3} ${shoulderY + 15}, ${shoulderCenterX - 1} ${shoulderY + 12} Z`}
        fill={chestFill}
        opacity={getZoneOpacity('Chest', primary, secondarySet)}
        stroke={isChestRed ? '#7f1d1d' : '#62626d'}
        strokeWidth="0.75"
      />
      <path
        d={`M ${shoulderCenterX + 1} ${shoulderY + 2} C ${shoulderCenterX + 8} ${shoulderY + 1}, ${shRX - 1} ${shoulderY + 3}, ${shRX - 1} ${shoulderY + 9} C ${shRX - 2} ${shoulderY + 15}, ${shoulderCenterX + 3} ${shoulderY + 15}, ${shoulderCenterX + 1} ${shoulderY + 12} Z`}
        fill={chestFill}
        opacity={getZoneOpacity('Chest', primary, secondarySet)}
        stroke={isChestRed ? '#7f1d1d' : '#62626d'}
        strokeWidth="0.75"
      />

      {/* Sculpted Rectus Abdominis (6-pack lines) */}
      <rect
        x={hipX - 7.5}
        y={shoulderY + 14.5}
        width="15"
        height={Math.max(12, hipY - shoulderY - 20)}
        rx="3"
        fill={absFill}
        opacity={getZoneOpacity('Core', primary, secondarySet)}
        stroke={isCoreRed ? '#7f1d1d' : '#71717a'}
        strokeWidth="0.65"
      />
      <line x1={hipX} y1={shoulderY + 15} x2={hipX} y2={hipY - 6} stroke={isCoreRed ? '#7f1d1d' : '#71717a'} strokeWidth="0.6" strokeOpacity="0.45" />
      <line x1={hipX - 6} y1={shoulderY + 21} x2={hipX + 6} y2={shoulderY + 21} stroke={isCoreRed ? '#7f1d1d' : '#71717a'} strokeWidth="0.55" strokeOpacity="0.4" />
      <line x1={hipX - 6} y1={shoulderY + 28} x2={hipX + 6} y2={shoulderY + 28} stroke={isCoreRed ? '#7f1d1d' : '#71717a'} strokeWidth="0.55" strokeOpacity="0.4" />

      {/* Head */}
      {renderSculptedHead(headX, headY, 'front34', palette)}

      {/* Left & Right Arms + Deltoids */}
      {renderSculptedLimb(leftArm.sx, leftArm.sy, leftArm.ex, leftArm.ey, 5.4, 4.4, armUpperFill, '#484852', isArmRed)}
      {renderSculptedLimb(leftArm.ex, leftArm.ey, leftArm.hx, leftArm.hy, 4.2, 2.8, forearmFill, '#484852', isForearmRed)}
      <ellipse cx={leftArm.sx} cy={leftArm.sy + 1} rx="6.2" ry="7.2" fill={deltFill} stroke="#484852" strokeWidth="0.8" />

      {renderSculptedLimb(rightArm.sx, rightArm.sy, rightArm.ex, rightArm.ey, 5.4, 4.4, armUpperFill, '#484852', isArmRed)}
      {renderSculptedLimb(rightArm.ex, rightArm.ey, rightArm.hx, rightArm.hy, 4.2, 2.8, forearmFill, '#484852', isForearmRed)}
      <ellipse cx={rightArm.sx} cy={rightArm.sy + 1} rx="6.2" ry="7.2" fill={deltFill} stroke="#484852" strokeWidth="0.8" />

      {/* Hands */}
      <circle cx={leftArm.hx} cy={leftArm.hy} r="3.2" fill={`url(#${palette.grayLightId})`} stroke="#484852" strokeWidth="0.7" />
      <circle cx={rightArm.hx} cy={rightArm.hy} r="3.2" fill={`url(#${palette.grayLightId})`} stroke="#484852" strokeWidth="0.7" />

      {/* Apparatus */}
      {angles.holdStyle !== 'back_shoulders' && (
        equip === 'barbell'
          ? renderApparatus('barbell', midHandX, midHandY, angles.holdStyle, palette, angles.tiltDeg ?? 0, 68)
          : angles.singleSharedApparatus
            ? renderApparatus(equip, midHandX, midHandY, angles.holdStyle, palette, angles.tiltDeg ?? 0)
            : (
              <>
                {renderApparatus(equip, leftArm.hx, leftArm.hy, angles.holdStyle, palette, angles.tiltDeg ?? 0)}
                {renderApparatus(equip, rightArm.hx, rightArm.hy, angles.holdStyle, palette, -(angles.tiltDeg ?? 0))}
              </>
            )
      )}
    </g>
  );
}

function AnatomicalSideFigure({
  xOffset,
  angles,
  primary,
  secondarySet,
  equip,
  palette,
}: {
  xOffset: number;
  angles: JointAngles;
  primary: MuscleGroup;
  secondarySet: Set<MuscleGroup>;
  equip: EquipmentType;
  palette: MusclePalette;
}) {
  const baseY = 176;
  const chestFill = getZoneFill('Chest', primary, secondarySet, palette);
  const backFill = getZoneFill('Back', primary, secondarySet, palette);
  const coreFill = getZoneFill('Core', primary, secondarySet, palette);
  const deltFill = getZoneFill('Shoulders', primary, secondarySet, palette);
  const bicepFill = getZoneFill('Biceps', primary, secondarySet, palette);
  const tricepFill = getZoneFill('Triceps', primary, secondarySet, palette);
  const armUpperFill = primary === 'Triceps' || secondarySet.has('Triceps') ? tricepFill : bicepFill;
  const forearmFill = getZoneFill('Forearms', primary, secondarySet, palette);
  const quadFill = getZoneFill('Quads', primary, secondarySet, palette);
  const hamFill = getZoneFill('Hamstrings', primary, secondarySet, palette);
  const thighFill = primary === 'Hamstrings' || secondarySet.has('Hamstrings') ? hamFill : quadFill;
  const gluteFill = getZoneFill('Glutes', primary, secondarySet, palette);
  const calfFill = getZoneFill('Calves', primary, secondarySet, palette);

  const isArmRed = primary === 'Biceps' || primary === 'Triceps' || secondarySet.has('Biceps') || secondarySet.has('Triceps');
  const isForearmRed = primary === 'Forearms' || secondarySet.has('Forearms');
  const isThighRed = primary === 'Quads' || primary === 'Hamstrings' || secondarySet.has('Quads') || secondarySet.has('Hamstrings');
  const isCalfRed = primary === 'Calves' || secondarySet.has('Calves');

  // Bench / Incline / Floor specialized lateral anatomy
  if (angles.stance === 'bench' || angles.stance === 'incline' || angles.stance === 'floor') {
    const isBench = angles.stance === 'bench';
    const isIncline = angles.stance === 'incline';
    const shoulderX = isIncline ? xOffset - 18 : xOffset - 26;
    const shoulderY = isBench ? 124 : isIncline ? 105 : 160;
    const hipX = xOffset + 14;
    const hipY = isBench ? 128 : isIncline ? 132 : 164;

    if (equip === 'bodyweight' && angles.holdStyle === 'none' && angles.torsoLean && angles.torsoLean < 25) {
      const lift = angles.depth ? 13 : 28;
      const sx = xOffset - 26;
      const sy = baseY - lift - 8;
      const hx = xOffset + 10;
      const hy = baseY - lift * 0.65;
      const fx = xOffset + 46;
      const fy = baseY - 2;
      return (
        <g>
          <ellipse cx={xOffset + 4} cy={baseY + 1} rx="48" ry="2.2" fill="#e4e4e7" />
          {renderSculptedLimb(hx, hy, fx, fy, 7.5, 4.2, thighFill, '#484852', isThighRed)}
          {renderSculptedLimb(sx, sy, hx, hy, 10.5, 8.2, primary === 'Chest' ? chestFill : coreFill, '#484852', primary === 'Chest' || primary === 'Core')}
          {renderSculptedHead(sx - 12, sy - 4, 'side', palette)}
          {renderSculptedLimb(sx, sy + 2, sx - (angles.depth ? 8 : 2), (sy + baseY) / 2, 5.2, 4, armUpperFill, '#484852', isArmRed)}
          {renderSculptedLimb(sx - (angles.depth ? 8 : 2), (sy + baseY) / 2, sx + 2, baseY - 2, 3.8, 2.8, forearmFill, '#484852', isForearmRed)}
          <ellipse cx={sx} cy={sy + 2} rx="5.8" ry="5.5" fill={deltFill} stroke="#484852" strokeWidth="0.8" />
        </g>
      );
    }

    if (angles.holdStyle === 'none' && angles.stance === 'floor') {
      const legRaise = angles.depth ? 26 : 11;
      return (
        <g>
          <ellipse cx={xOffset} cy={baseY + 1} rx="50" ry="2.2" fill="#e4e4e7" />
          {renderSculptedLimb(xOffset - 24, baseY - (angles.depth ? 16 : 8), xOffset + 10, baseY - 5, 9.5, 8, coreFill, '#484852', primary === 'Core')}
          {renderSculptedHead(xOffset - 36, baseY - (angles.depth ? 20 : 10), 'side', palette)}
          {renderSculptedLimb(xOffset - 25, baseY - (angles.depth ? 17 : 8), xOffset - 52, baseY - (angles.depth ? 24 : 12), 4.6, 3, armUpperFill, '#484852', isArmRed)}
          {renderSculptedLimb(xOffset + 10, baseY - 5, xOffset + 50, baseY - legRaise, 7, 3.8, thighFill, '#484852', isThighRed)}
        </g>
      );
    }

    const rad = (angles.armAngle * Math.PI) / 180;
    const ex = shoulderX - Math.cos(rad) * 22;
    const ey = shoulderY - Math.sin(rad) * 22;
    const forearmRad = ((angles.armAngle + angles.forearmBend) * Math.PI) / 180;
    const hx = ex - Math.cos(forearmRad) * 18;
    const hy = ey - Math.sin(forearmRad) * 18;

    const torsoZoneFill =
      primary === 'Chest' || secondarySet.has('Chest')
        ? chestFill
        : primary === 'Back' || secondarySet.has('Back')
          ? backFill
          : coreFill;

    return (
      <g>
        <ellipse cx={xOffset} cy={baseY + 1} rx="48" ry="2.2" fill="#e4e4e7" />
        {isBench && (
          <g>
            <rect x={xOffset - 42} y="132" width="66" height="7" rx="3" fill="#18181b" />
            <rect x={xOffset - 32} y="139" width="5" height="37" fill="#a1a1aa" stroke="#52525b" strokeWidth="0.6" />
            <rect x={xOffset + 10} y="139" width="5" height="37" fill="#a1a1aa" stroke="#52525b" strokeWidth="0.6" />
          </g>
        )}
        {isIncline && (
          <g>
            <line x1={xOffset - 34} y1="98" x2={xOffset + 12} y2="136" stroke="#18181b" strokeWidth="7" strokeLinecap="round" />
            <rect x={xOffset + 4} y="136" width="22" height="6" rx="2" fill="#18181b" />
            <rect x={xOffset + 14} y="142" width="5" height="34" fill="#a1a1aa" stroke="#52525b" strokeWidth="0.6" />
            <rect x={xOffset - 22} y="114" width="5" height="62" fill="#a1a1aa" stroke="#52525b" strokeWidth="0.6" />
          </g>
        )}
        {renderSculptedLimb(hipX, hipY, hipX + 23, hipY - 3, 8, 5.8, thighFill, '#484852', isThighRed)}
        {renderSculptedLimb(hipX + 23, hipY - 3, hipX + 29, baseY - 2, 5.5, 3.2, calfFill, '#484852', isCalfRed)}
        {renderSculptedLimb(shoulderX, shoulderY, hipX, hipY, 11, 8.8, torsoZoneFill, '#484852', primary === 'Chest' || primary === 'Back' || primary === 'Core')}
        <ellipse cx={hipX - 1} cy={hipY} rx="7.5" ry="7" fill="#27272a" stroke="#18181b" strokeWidth="0.8" />
        {renderSculptedHead(shoulderX - 11, shoulderY - (isIncline ? 10 : 4), 'side', palette)}
        {renderSculptedLimb(shoulderX, shoulderY, ex, ey, 5.2, 4.2, armUpperFill, '#484852', isArmRed)}
        {renderSculptedLimb(ex, ey, hx, hy, 4, 2.8, forearmFill, '#484852', isForearmRed)}
        <ellipse cx={shoulderX} cy={shoulderY} rx="6" ry="5.5" fill={deltFill} stroke="#484852" strokeWidth="0.8" />
        {renderApparatus(equip, hx, hy, angles.holdStyle, palette, angles.tiltDeg ?? 0, 56)}
      </g>
    );
  }

  // Bridge / Hip Thrust
  if (angles.stance === 'bridge') {
    const lift = angles.depth ? 28 : 4;
    const shoulderX = xOffset - 28;
    const shoulderY = angles.holdStyle === 'hip_crease' && equip === 'barbell' ? 132 : 160;
    const hipX = xOffset + 6;
    const hipY = baseY - 12 - lift;
    const kneeX = xOffset + 34;
    const kneeY = baseY - 34;
    const footX = xOffset + 42;
    const footY = baseY - 2;

    return (
      <g>
        <ellipse cx={xOffset} cy={baseY + 1} rx="52" ry="2.2" fill="#e4e4e7" />
        {equip === 'barbell' && (
          <rect x={xOffset - 46} y="134" width="24" height="42" rx="3" fill="#27272a" opacity="0.88" />
        )}
        {renderSculptedLimb(hipX, hipY, kneeX, kneeY, 8.5, 6, thighFill, '#484852', isThighRed)}
        {renderSculptedLimb(kneeX, kneeY, footX, footY, 5.6, 3.2, calfFill, '#484852', isCalfRed)}
        {renderSculptedLimb(shoulderX, shoulderY, hipX, hipY, 10.5, 8.5, coreFill, '#484852', primary === 'Core')}
        <ellipse cx={hipX - 2} cy={hipY + 2} rx="8.5" ry="7.8" fill={gluteFill} stroke="#484852" strokeWidth="0.85" />
        {renderSculptedHead(shoulderX - 11, shoulderY - 9, 'side', palette)}
        {renderSculptedLimb(shoulderX, shoulderY + 2, shoulderX + 14, shoulderY + 11, 4.6, 3.8, armUpperFill, '#484852', isArmRed)}
        {renderSculptedLimb(shoulderX + 14, shoulderY + 11, hipX, hipY - 3, 3.6, 2.8, forearmFill, '#484852', isForearmRed)}
        {renderApparatus(equip, hipX, hipY - 5, angles.holdStyle, palette, 0, 56)}
      </g>
    );
  }

  // Seated Lateral Profile (Wrist Curl, Concentration Curl, Seated Calf, Russian Twist)
  if (angles.stance === 'seated') {
    const seatY = 134;
    const leanDeg = angles.torsoLean ?? 4;
    const leanRad = (leanDeg * Math.PI) / 180;
    const hipX = xOffset - 6;
    const hipY = seatY - 4;
    const shoulderX = hipX + Math.sin(leanRad) * 40;
    const shoulderY = hipY - Math.cos(leanRad) * 40;
    const kneeX = hipX + 27;
    const kneeY = seatY - 2;
    const heelLift = angles.calfBlock && angles.depth ? 7 : 0;

    const armRad = (angles.armAngle * Math.PI) / 180;
    const ex = shoulderX + Math.sin(armRad) * 21;
    const ey = shoulderY + Math.cos(armRad) * 21;
    const foreRad = ((angles.armAngle + angles.forearmBend) * Math.PI) / 180;
    const hx = angles.holdStyle === 'forearm_knee' ? kneeX + 6 : ex + Math.sin(foreRad) * 18;
    const hy = angles.holdStyle === 'forearm_knee' ? kneeY - 5 : ey + Math.cos(foreRad) * 18;

    return (
      <g>
        <ellipse cx={xOffset + 4} cy={baseY + 1} rx="42" ry="2.2" fill="#e4e4e7" />
        {angles.torsoLean !== -36 && (
          <g>
            <rect x={xOffset - 26} y={seatY} width="38" height="6" rx="2.5" fill="#18181b" />
            <rect x={xOffset - 22} y={seatY + 6} width="4.5" height={baseY - seatY - 6} fill="#a1a1aa" stroke="#52525b" strokeWidth="0.6" />
            <rect x={xOffset + 2} y={seatY + 6} width="4.5" height={baseY - seatY - 6} fill="#a1a1aa" stroke="#52525b" strokeWidth="0.6" />
          </g>
        )}
        {angles.calfBlock && (
          <rect x={kneeX - 5} y={baseY - 6} width="16" height="6" rx="1.5" fill="#71717a" stroke="#3f3f46" strokeWidth="0.6" />
        )}
        {renderSculptedLimb(hipX, hipY, kneeX, kneeY - heelLift, 8.2, 6, thighFill, '#484852', isThighRed)}
        {renderSculptedLimb(kneeX, kneeY - heelLift, kneeX + 2, baseY - 3 - heelLift, 5.8, 3.2, calfFill, '#484852', isCalfRed)}
        {renderSculptedLimb(hipX, hipY, shoulderX, shoulderY, 9.2, 11, primary === 'Core' ? coreFill : `url(#${palette.grayLightId})`, '#484852', primary === 'Core')}
        <ellipse cx={hipX} cy={hipY} rx="7.5" ry="7" fill="#27272a" stroke="#18181b" strokeWidth="0.8" />
        {renderSculptedHead(shoulderX + Math.sin(leanRad) * 11, shoulderY - Math.cos(leanRad) * 13, 'side', palette)}
        {renderSculptedLimb(shoulderX, shoulderY, ex, ey, 5, 4, armUpperFill, '#484852', isArmRed)}
        {renderSculptedLimb(ex, ey, hx, hy, 4, 2.8, forearmFill, '#484852', isForearmRed)}
        <ellipse cx={shoulderX} cy={shoulderY} rx="5.8" ry="5.5" fill={deltFill} stroke="#484852" strokeWidth="0.8" />
        {renderApparatus(equip, hx, hy, angles.holdStyle, palette, angles.tiltDeg ?? 0, 48)}
      </g>
    );
  }

  // Upright / Hinged / Split-Squat / Bulgarian / Deadlift Profile
  const depth = angles.depth ?? 0;
  const leanDeg = angles.torsoLean ?? 4;
  const leanRad = (leanDeg * Math.PI) / 180;
  const hipDrop =
    angles.stance === 'squat' || angles.stance === 'wide'
      ? depth * 34
      : angles.stance === 'lunge' || angles.stance === 'bulgarian'
        ? depth * 22
        : 0;

  const hipX = xOffset - (angles.stance === 'hinge' ? 10 : depth * 8);
  const hipY = 104 + hipDrop;
  const shoulderX = hipX + Math.sin(leanRad) * 44;
  const shoulderY = hipY - Math.cos(leanRad) * 44;
  const headX = shoulderX + Math.sin(leanRad) * 11;
  const headY = shoulderY - Math.cos(leanRad) * 14;

  let frontKneeX = hipX + (angles.stance === 'squat' ? depth * 18 + 6 : 5);
  let frontKneeY = 138 + hipDrop * 0.45;
  let frontFootX = xOffset + 8;
  const frontFootY = baseY - 2;

  let backKneeX = hipX - 4;
  let backKneeY = 140;
  let backFootX = xOffset - 8;
  let backFootY = baseY - 2;

  if (angles.stance === 'lunge' || angles.stance === 'bulgarian') {
    frontKneeX = hipX + 24;
    frontKneeY = 134 + depth * 10;
    frontFootX = xOffset + 24;
    backKneeX = hipX - 18;
    backKneeY = 140 + depth * 18;
    backFootX = xOffset - 28;
    backFootY = angles.stance === 'bulgarian' ? baseY - 26 : baseY - 2;
  } else if (angles.stance === 'hinge' && depth > 0.8) {
    backKneeX = hipX - 24;
    backKneeY = hipY + 8;
    backFootX = hipX - 46;
    backFootY = hipY + 14;
  } else if (angles.stance === 'hinge' && depth > 0.3) {
    frontKneeX = hipX + 10;
    frontKneeY = 138;
    backKneeX = hipX + 5;
    backKneeY = 140;
  }

  const armRad = (angles.armAngle * Math.PI) / 180;
  const ex = shoulderX + Math.sin(armRad) * 22;
  const ey = shoulderY + Math.cos(armRad) * 22;
  const foreRad = ((angles.armAngle + angles.forearmBend) * Math.PI) / 180;
  const hx = ex + Math.sin(foreRad) * 19;
  const hy = angles.holdStyle === 'floor_deadlift' ? baseY - 12 : ey + Math.cos(foreRad) * 19;

  const appX = angles.holdStyle === 'front_rack' ? shoulderX + 6 : hx;
  const appY = angles.holdStyle === 'front_rack' ? shoulderY - 2 : hy;

  const torsoSideFill =
    primary === 'Back' || secondarySet.has('Back')
      ? backFill
      : primary === 'Core' || secondarySet.has('Core')
        ? coreFill
        : primary === 'Chest' || secondarySet.has('Chest')
          ? chestFill
          : `url(#${palette.grayLightId})`;

  return (
    <g>
      <ellipse cx={xOffset} cy={baseY + 1} rx="42" ry="2.2" fill="#e4e4e7" />
      {angles.stance === 'bulgarian' && (
        <g>
          <rect x={backFootX - 12} y={baseY - 26} width="20" height="6" rx="2" fill="#18181b" />
          <rect x={backFootX - 4} y={baseY - 20} width="4.5" height="20" fill="#a1a1aa" stroke="#52525b" strokeWidth="0.6" />
        </g>
      )}

      {/* Far leg (shadowed) */}
      <g opacity="0.72">
        {renderSculptedLimb(hipX, hipY, backKneeX, backKneeY, 8, 5.8, thighFill, '#484852', isThighRed)}
        {renderSculptedLimb(backKneeX, backKneeY, backFootX, backFootY, 5.4, 3.2, calfFill, '#484852', isCalfRed)}
      </g>

      {/* Near leg */}
      {renderSculptedLimb(hipX, hipY, frontKneeX, frontKneeY, 8.6, 6.2, thighFill, '#484852', isThighRed)}
      {renderSculptedLimb(frontKneeX, frontKneeY, frontFootX, frontFootY, 5.8, 3.2, calfFill, '#484852', isCalfRed)}
      <ellipse cx={frontFootX + 4} cy={frontFootY + 1} rx="6" ry="2.3" fill={`url(#${palette.grayMidId})`} stroke="#484852" strokeWidth="0.7" />

      {/* Off-arm brace (e.g. single arm row) */}
      {angles.offArmAngle !== undefined && (
        <g opacity="0.75">
          {renderSculptedLimb(
            shoulderX,
            shoulderY + 2,
            shoulderX + Math.sin((angles.offArmAngle * Math.PI) / 180) * 20,
            shoulderY + Math.cos((angles.offArmAngle * Math.PI) / 180) * 20,
            4.5,
            3.2,
            `url(#${palette.grayDeepId})`,
            '#484852',
            false
          )}
        </g>
      )}

      {/* Torso + Shorts/Glutes */}
      {renderSculptedLimb(hipX, hipY, shoulderX, shoulderY, 9, 11.2, torsoSideFill, '#484852', primary === 'Back' || primary === 'Core' || primary === 'Chest')}
      <ellipse
        cx={hipX - 1}
        cy={hipY + 1}
        rx="8.5"
        ry="7.5"
        fill={primary === 'Glutes' || secondarySet.has('Glutes') ? gluteFill : '#27272a'}
        stroke="#18181b"
        strokeWidth="0.8"
      />

      {/* Head */}
      {renderSculptedHead(headX, headY, 'side', palette)}

      {/* Near Arm */}
      {renderSculptedLimb(shoulderX, shoulderY, ex, ey, 5.2, 4.2, armUpperFill, '#484852', isArmRed)}
      {renderSculptedLimb(ex, ey, hx, hy, 4, 2.8, forearmFill, '#484852', isForearmRed)}
      <ellipse cx={shoulderX} cy={shoulderY} rx="6" ry="5.6" fill={deltFill} stroke="#484852" strokeWidth="0.8" />
      <circle cx={hx} cy={hy} r="3" fill={`url(#${palette.grayLightId})`} stroke="#484852" strokeWidth="0.7" />

      {/* Apparatus */}
      {renderApparatus(equip, appX, appY, angles.holdStyle, palette, angles.tiltDeg ?? 0, 56)}
    </g>
  );
}

export function ExercisePoseDiagram({ exercise, compact = false }: ExercisePoseDiagramProps) {
  const uid = useId().replace(/:/g, '');
  const palette: MusclePalette = {
    primaryId: `anat-red-p-${uid}`,
    secondaryId: `anat-red-s-${uid}`,
    grayLightId: `anat-gray-l-${uid}`,
    grayMidId: `anat-gray-m-${uid}`,
    grayDeepId: `anat-gray-d-${uid}`,
    plateGradId: `anat-plate-${uid}`,
    barGradId: `anat-bar-${uid}`,
  };

  const pose: DiagramPose =
    exercise.diagramPose ||
    (exercise.muscleGroup === 'Chest'
      ? 'floor_press'
      : exercise.muscleGroup === 'Back'
        ? 'bent_row'
        : exercise.muscleGroup === 'Shoulders'
          ? 'lateral_raise'
          : exercise.muscleGroup === 'Biceps'
            ? 'bicep_curl'
            : exercise.muscleGroup === 'Triceps'
              ? 'overhead_tricep'
              : exercise.muscleGroup === 'Forearms'
                ? 'wrist_curl'
                : exercise.muscleGroup === 'Core'
                  ? 'russian_twist'
                  : exercise.muscleGroup === 'Glutes'
                    ? 'glute_bridge'
                    : exercise.muscleGroup === 'Quads'
                      ? 'goblet_squat'
                      : exercise.muscleGroup === 'Hamstrings'
                        ? 'rdl'
                        : 'calf_raise');

  const secondarySet = new Set<MuscleGroup>(resolveSecondaryMuscleGroups(exercise.secondaryMuscles));
  const { start, peak } = getStartPeakKinematics(pose, exercise.equipmentType);

  return (
    <div className="w-full h-full bg-white flex flex-col items-center justify-center relative select-none overflow-hidden">
      <svg
        viewBox="0 0 400 200"
        className="w-full h-full object-contain"
        role="img"
        aria-label={`${exercise.name} anatomical start and peak diagram`}
      >
        <defs>
          <linearGradient id={palette.primaryId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e45f4c" />
            <stop offset="55%" stopColor="#c94a38" />
            <stop offset="100%" stopColor="#992e1f" />
          </linearGradient>
          <linearGradient id={palette.secondaryId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#eba296" />
            <stop offset="100%" stopColor="#cf7061" />
          </linearGradient>
          <linearGradient id={palette.grayLightId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f4f4f6" />
            <stop offset="55%" stopColor="#dcdce2" />
            <stop offset="100%" stopColor="#b0b0ba" />
          </linearGradient>
          <linearGradient id={palette.grayMidId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#d4d4dc" />
            <stop offset="100%" stopColor="#9494a0" />
          </linearGradient>
          <linearGradient id={palette.grayDeepId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a1a1aa" />
            <stop offset="100%" stopColor="#62626d" />
          </linearGradient>
          <linearGradient id={palette.plateGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3f3f46" />
            <stop offset="50%" stopColor="#18181b" />
            <stop offset="100%" stopColor="#09090b" />
          </linearGradient>
          <linearGradient id={palette.barGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#a1a1aa" />
            <stop offset="100%" stopColor="#52525b" />
          </linearGradient>
        </defs>

        <rect width="400" height="200" fill="#ffffff" />

        {/* Start Pose (Left) */}
        {start.view === 'front34' ? (
          <AnatomicalFront34Figure
            xOffset={104}
            angles={start}
            primary={exercise.muscleGroup}
            secondarySet={secondarySet}
            equip={exercise.equipmentType}
            palette={palette}
          />
        ) : (
          <AnatomicalSideFigure
            xOffset={104}
            angles={start}
            primary={exercise.muscleGroup}
            secondarySet={secondarySet}
            equip={exercise.equipmentType}
            palette={palette}
          />
        )}

        {/* Peak Pose (Right) */}
        {peak.view === 'front34' ? (
          <AnatomicalFront34Figure
            xOffset={296}
            angles={peak}
            primary={exercise.muscleGroup}
            secondarySet={secondarySet}
            equip={exercise.equipmentType}
            palette={palette}
          />
        ) : (
          <AnatomicalSideFigure
            xOffset={296}
            angles={peak}
            primary={exercise.muscleGroup}
            secondarySet={secondarySet}
            equip={exercise.equipmentType}
            palette={palette}
          />
        )}

        {!compact && (
          <>
            <text
              x="104"
              y="193"
              textAnchor="middle"
              fill="#71717a"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="1.3"
            >
              START
            </text>
            <text
              x="296"
              y="193"
              textAnchor="middle"
              fill="#18181b"
              fontWeight="600"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="1.3"
            >
              PEAK
            </text>
          </>
        )}
      </svg>
    </div>
  );
}
