import json
import joblib
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.model_selection import train_test_split, GridSearchCV
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
from data_preprocessor import preprocess_data

def main():
    # Load & preprocess
    df = pd.read_csv('data/training_data.csv')
    print(f"Data loaded: {len(df)} rows.")
    X, y = preprocess_data(df)
    print(f"Features shape: {X.shape}, target shape: {y.shape}")

    # Split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )
    print(f"Training samples: {len(X_train)}, Test samples: {len(X_test)}")

    # Grid for GradientBoosting
    param_grid = {
        'n_estimators': [50, 100, 200],
        'learning_rate': [0.01, 0.1, 0.2],
        'max_depth': [3, 5, 7]
    }

    gb = GradientBoostingRegressor(random_state=42)
    grid = GridSearchCV(
        gb,
        param_grid,
        scoring='neg_mean_squared_error',
        cv=3,
        n_jobs=-1,
        verbose=1,
        refit=True
    )

    # Fit
    grid.fit(X_train, y_train)

    best = grid.best_estimator_
    best_params = grid.best_params_
    best_cv_mse = -grid.best_score_

    print("Best params:", best_params)
    print(f"Best cross-validated MSE: {best_cv_mse:.4f}")

    preds = best.predict(X_test)
    test_mse = mean_squared_error(y_test, preds)
    test_mae = mean_absolute_error(y_test, preds)
    test_r2 = r2_score(y_test, preds)

    print("Test set performance:")
    print(f"  MSE: {test_mse:.4f}")
    print(f"  MAE: {test_mae:.4f}")
    print(f"  R2 : {test_r2:.4f}")

    # Save
    joblib.dump(best, 'models/best_gradient_boosting.joblib')
    print("Saved best GradientBoosting model to models/best_gradient_boosting.joblib")

    report = {
        'best_params': best_params,
        'best_cv_mse': float(best_cv_mse),
        'test_mse': float(test_mse),
        'test_mae': float(test_mae),
        'test_r2': float(test_r2)
    }
    with open('models/gradient_boosting_report.json', 'w') as f:
        json.dump(report, f, indent=2)
    print("Saved report to models/gradient_boosting_report.json")

if __name__ == "__main__":
    main()
