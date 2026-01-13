import { describe, it, expect, beforeEach } from 'vitest';
import { PatientModel, PATIENT_CONSTRAINTS, VENTILATION_RECOMMENDATIONS } from '../models/PatientModel';

describe('PatientModel', () => {
  let patientModel: PatientModel;

  beforeEach(() => {
    patientModel = new PatientModel();
  });

  describe('calculateIdealBodyWeight', () => {
    it('should calculate IBW for male patient', () => {
      // For 170cm male: 50 + 2.3 * (66.93 - 60) = 65.94 kg
      const ibw = patientModel.calculateIdealBodyWeight({
        height: 170,
        gender: 'male',
      });

      expect(ibw).toBeCloseTo(66, 0);
    });

    it('should calculate IBW for female patient', () => {
      // For 165cm female: 45.5 + 2.3 * (64.96 - 60) = 56.91 kg
      const ibw = patientModel.calculateIdealBodyWeight({
        height: 165,
        gender: 'female',
      });

      expect(ibw).toBeCloseTo(57, 0);
    });

    it('should handle short patients', () => {
      const ibw = patientModel.calculateIdealBodyWeight({
        height: 140,
        gender: 'male',
      });

      expect(ibw).toBeGreaterThanOrEqual(0);
    });
  });

  describe('calculatePredictedBodyWeight', () => {
    it('should return same as IBW', () => {
      const params = { height: 175, gender: 'male' as const };
      const ibw = patientModel.calculateIdealBodyWeight(params);
      const pbw = patientModel.calculatePredictedBodyWeight(params);

      expect(pbw).toBe(ibw);
    });
  });

  describe('calculateBMI', () => {
    it('should calculate correct BMI', () => {
      // 70kg, 175cm => 70 / 1.75^2 = 22.86
      const bmi = patientModel.calculateBMI(175, 70);
      expect(bmi).toBeCloseTo(22.86, 1);
    });

    it('should handle zero height', () => {
      expect(patientModel.calculateBMI(0, 70)).toBe(0);
    });
  });

  describe('getBMICategory', () => {
    it('should return correct categories', () => {
      expect(patientModel.getBMICategory(17)).toBe('Underweight');
      expect(patientModel.getBMICategory(22)).toBe('Normal');
      expect(patientModel.getBMICategory(27)).toBe('Overweight');
      expect(patientModel.getBMICategory(32)).toBe('Obese Class I');
      expect(patientModel.getBMICategory(37)).toBe('Obese Class II');
      expect(patientModel.getBMICategory(42)).toBe('Obese Class III');
    });
  });

  describe('validatePatient', () => {
    it('should validate correct patient data', () => {
      const result = patientModel.validatePatient({
        height: 175,
        weight: 70,
        gender: 'male',
        age: 45,
      });

      expect(result.valid).toBe(true);
      expect(Object.keys(result.errors)).toHaveLength(0);
    });

    it('should reject height outside constraints', () => {
      const tooShort = patientModel.validatePatient({
        height: 50,
        weight: 70,
        gender: 'male',
        age: 45,
      });
      expect(tooShort.valid).toBe(false);
      expect(tooShort.errors.height).toBeDefined();

      const tooTall = patientModel.validatePatient({
        height: 250,
        weight: 70,
        gender: 'male',
        age: 45,
      });
      expect(tooTall.valid).toBe(false);
      expect(tooTall.errors.height).toBeDefined();
    });

    it('should reject weight outside constraints', () => {
      const tooLight = patientModel.validatePatient({
        height: 175,
        weight: 10,
        gender: 'male',
        age: 45,
      });
      expect(tooLight.valid).toBe(false);
      expect(tooLight.errors.weight).toBeDefined();

      const tooHeavy = patientModel.validatePatient({
        height: 175,
        weight: 400,
        gender: 'male',
        age: 45,
      });
      expect(tooHeavy.valid).toBe(false);
      expect(tooHeavy.errors.weight).toBeDefined();
    });

    it('should reject pediatric patients', () => {
      const result = patientModel.validatePatient({
        height: 150,
        weight: 40,
        gender: 'female',
        age: 15,
      });

      expect(result.valid).toBe(false);
      expect(result.errors.age).toBeDefined();
    });

    it('should require all fields', () => {
      const result = patientModel.validatePatient({});

      expect(result.valid).toBe(false);
      expect(result.errors.height).toBeDefined();
      expect(result.errors.weight).toBeDefined();
      expect(result.errors.gender).toBeDefined();
      expect(result.errors.age).toBeDefined();
    });

    it('should warn for underweight patients', () => {
      const result = patientModel.validatePatient({
        height: 180,
        weight: 50,
        gender: 'male',
        age: 30,
      });

      expect(result.valid).toBe(true);
      expect(result.warnings.bmi).toBeDefined();
    });

    it('should warn for severely obese patients', () => {
      const result = patientModel.validatePatient({
        height: 170,
        weight: 120,
        gender: 'male',
        age: 40,
      });

      expect(result.valid).toBe(true);
      expect(result.warnings.bmi).toBeDefined();
    });
  });

  describe('createPatient', () => {
    it('should create valid patient with calculated values', () => {
      const patient = patientModel.createPatient(175, 70, 'male', 45);

      expect(patient).not.toBeNull();
      expect(patient!.height).toBe(175);
      expect(patient!.weight).toBe(70);
      expect(patient!.gender).toBe('male');
      expect(patient!.age).toBe(45);
      expect(patient!.idealBodyWeight).toBeGreaterThan(0);
      expect(patient!.predictedBodyWeight).toBeGreaterThan(0);
    });

    it('should return null for invalid data', () => {
      const patient = patientModel.createPatient(50, 70, 'male', 45);
      expect(patient).toBeNull();
    });
  });

  describe('setPatient / getPatient', () => {
    it('should store and retrieve patient', () => {
      const patient = patientModel.createPatient(175, 70, 'male', 45);
      patientModel.setPatient(patient);

      expect(patientModel.getPatient()).toEqual(patient);
    });

    it('should clear patient with null', () => {
      const patient = patientModel.createPatient(175, 70, 'male', 45);
      patientModel.setPatient(patient);
      patientModel.setPatient(null);

      expect(patientModel.getPatient()).toBeNull();
    });
  });

  describe('getLungProtectiveRecommendations', () => {
    it('should calculate recommendations based on IBW', () => {
      const patient = patientModel.createPatient(175, 70, 'male', 45);
      const recommendations = patientModel.getLungProtectiveRecommendations(patient!);

      // TV should be 6-8 mL/kg IBW
      expect(recommendations.recommendedTidalVolume.min).toBeGreaterThan(300);
      expect(recommendations.recommendedTidalVolume.max).toBeLessThan(700);
      expect(recommendations.recommendedTidalVolume.max).toBeGreaterThan(
        recommendations.recommendedTidalVolume.min
      );
    });

    it('should adjust compliance for elderly patients', () => {
      const youngPatient = patientModel.createPatient(175, 70, 'male', 45);
      const elderlyPatient = patientModel.createPatient(175, 70, 'male', 75);

      const youngRecs = patientModel.getLungProtectiveRecommendations(youngPatient!);
      const elderlyRecs = patientModel.getLungProtectiveRecommendations(elderlyPatient!);

      expect(elderlyRecs.expectedCompliance.max).toBeLessThan(
        youngRecs.expectedCompliance.max
      );
    });
  });

  describe('calculateMinuteVentilation', () => {
    it('should calculate correct minute ventilation', () => {
      // 500mL * 14/min = 7 L/min
      const mv = patientModel.calculateMinuteVentilation(500, 14);
      expect(mv).toBe(7);
    });
  });

  describe('isTidalVolumeLungProtective', () => {
    it('should approve lung protective volumes', () => {
      const patient = patientModel.createPatient(175, 70, 'male', 45);
      // IBW ~69kg, so 6-8 mL/kg = 414-552 mL
      const result = patientModel.isTidalVolumeLungProtective(450, patient!);

      expect(result.safe).toBe(true);
    });

    it('should reject volumes too low', () => {
      const patient = patientModel.createPatient(175, 70, 'male', 45);
      const result = patientModel.isTidalVolumeLungProtective(200, patient!);

      expect(result.safe).toBe(false);
      expect(result.message).toContain('too low');
    });

    it('should reject volumes too high', () => {
      const patient = patientModel.createPatient(175, 70, 'male', 45);
      const result = patientModel.isTidalVolumeLungProtective(800, patient!);

      expect(result.safe).toBe(false);
      expect(result.message).toContain('exceeds');
    });
  });

  describe('calculateDrivingPressure', () => {
    it('should calculate correct driving pressure', () => {
      const result = patientModel.calculateDrivingPressure(25, 10);

      expect(result.value).toBe(15);
      expect(result.safe).toBe(true);
    });

    it('should flag excessive driving pressure', () => {
      const result = patientModel.calculateDrivingPressure(35, 10);

      expect(result.value).toBe(25);
      expect(result.safe).toBe(false);
    });
  });

  describe('getRecommendedFiO2', () => {
    it('should maintain FiO2 when SpO2 in range', () => {
      const result = patientModel.getRecommendedFiO2(94, 0.4);

      expect(result.fio2).toBe(0.4);
      expect(result.action).toContain('Maintain');
    });

    it('should recommend increase for low SpO2', () => {
      const result = patientModel.getRecommendedFiO2(88, 0.4);

      expect(result.fio2).toBeGreaterThan(0.4);
      expect(result.action).toContain('increasing');
    });

    it('should recommend decrease for high SpO2 with high FiO2', () => {
      const result = patientModel.getRecommendedFiO2(98, 0.6);

      expect(result.fio2).toBeLessThan(0.6);
      expect(result.action).toContain('weaning');
    });
  });

  describe('clear', () => {
    it('should clear patient data', () => {
      const patient = patientModel.createPatient(175, 70, 'male', 45);
      patientModel.setPatient(patient);
      patientModel.clear();

      expect(patientModel.getPatient()).toBeNull();
    });
  });
});
