from server.engine.uncertainty import beta_interval, straddles


def test_interval_contains_rate_and_narrows_with_n():
    lo, hi = beta_interval(13, 837)
    assert lo < 13 / 837 < hi
    lo2, hi2 = beta_interval(130, 8370)
    assert (hi2 - lo2) < (hi - lo)


def test_interval_zero_trials_is_whole_range():
    assert beta_interval(0, 0) == (0.0, 1.0)


def test_straddles():
    assert straddles(0.006, 0.012, 0.008) and not straddles(0.009, 0.012, 0.008)
