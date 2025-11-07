# ml-models/training/hyperparameter_tuning.py
import json
import joblib
import pandas as pd
import numpy as np
from sklearn.tree import DecisionTreeRegressor
from sklearn.model_selection import train_test_split, GridSearchCV
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
from data_preprocessor import preprocess_data

def choose_cv(n_samples):
    # pick a reasonable CV based on dataset size
    if n_samples < 50:
        return 3
    if n_samples < 200:
        return 5
    return 10

def main():
    # Load & preprocess
    df = pd.read_csv('data/training_data.csv')
    print(f"Data loaded: {len(df)} rows.")
    X, y = preprocess_data(df)
    print(f"Features shape: {X.shape}, target shape: {y.shape}")

    # Hold-out split for final evaluation
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )
    print(f"Training samples: {len(X_train)}, Test samples: {len(X_test)}")

    cv = choose_cv(len(X_train))
    print(f"Using {cv}-fold CV for GridSearch.")

    # Grid for DecisionTree
    param_grid = {
        'max_depth': [None, 3, 5, 10, 20],
        'min_samples_split': [2, 5, 10],
        'min_samples_leaf': [1, 2, 4]
    }

    dt = DecisionTreeRegressor(random_state=42)
    grid = GridSearchCV(
        dt,
        param_grid,
        scoring='neg_mean_squared_error',
        cv=cv,
        n_jobs=-1,
        verbose=1,
        refit=True
    )

    # run grid search
    grid.fit(X_train, y_train)

    # best estimator & CV score (convert to positive MSE)
    best = grid.best_estimator_
    best_params = grid.best_params_
    best_cv_mse = -grid.best_score_

    print("Best params:", best_params)
    print(f"Best cross-validated MSE: {best_cv_mse:.4f}")

    # Evaluate on hold-out test set
    preds = best.predict(X_test)
    test_mse = mean_squared_error(y_test, preds)
    test_mae = mean_absolute_error(y_test, preds)
    test_r2 = r2_score(y_test, preds)

    print("Test set performance:")
    print(f"  MSE: {test_mse:.4f}")
    print(f"  MAE: {test_mae:.4f}")
    print(f"  R2 : {test_r2:.4f}")

    # Save best model and report
    joblib.dump(best, 'models/best_decision_tree.joblib')
    print("Saved best model to models/best_decision_tree.joblib")

    report = {
        'best_params': best_params,
        'best_cv_mse': float(best_cv_mse),
        'test_mse': float(test_mse),
        'test_mae': float(test_mae),
        'test_r2': float(test_r2)
    }
    with open('models/hyperparam_tuning_report.json', 'w') as f:
        json.dump(report, f, indent=2)
    print("Saved report to models/hyperparam_tuning_report.json")

if __name__ == "__main__":
    main()
