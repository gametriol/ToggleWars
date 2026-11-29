import { Router, Request, Response, NextFunction } from 'express';
import { flagsmithService } from '../services/flagsmith';
import { CompareResult, Flag } from '../types';

const router = Router();

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const envKeysParam = req.query.envKeys as string | undefined;
    if (!envKeysParam) {
      res.status(400).json({
        message: 'envKeys query parameter is required (comma-separated environment keys)',
        status: 400,
      });
      return;
    }

    const envKeys = envKeysParam.split(',').map((key) => key.trim()).filter(Boolean);
    if (envKeys.length < 2) {
      res.status(400).json({
        message: 'At least two environment keys are required for comparison',
        status: 400,
      });
      return;
    }

    const flagsByEnv: Record<string, Flag[]> = {};
    await Promise.all(
      envKeys.map(async (envKey) => {
        const flags = await flagsmithService.getFlags(envKey);
        flagsByEnv[envKey] = flags;
      })
    );

    const allFeatureNames = new Set<string>();
    const featureIdMap = new Map<string, number>();

    for (const flags of Object.values(flagsByEnv)) {
      for (const flag of flags) {
        allFeatureNames.add(flag.feature.name);
        featureIdMap.set(flag.feature.name, flag.feature.id);
      }
    }

    const comparison: CompareResult[] = Array.from(allFeatureNames)
      .sort()
      .map((featureName) => {
        const environments: CompareResult['environments'] = {};

        for (const envKey of envKeys) {
          const envFlags = flagsByEnv[envKey] || [];
          const flag = envFlags.find((f) => f.feature.name === featureName);

          if (flag) {
            environments[envKey] = {
              enabled: flag.enabled,
              value: flag.feature_state_value,
            };
          } else {
            environments[envKey] = {
              enabled: false,
              value: null,
            };
          }
        }

        return {
          featureName,
          featureId: featureIdMap.get(featureName) || 0,
          environments,
        };
      });

    res.json({
      envKeys,
      features: comparison,
      totalFeatures: comparison.length,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
